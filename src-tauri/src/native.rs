use flate2::read::GzDecoder;
use reqwest::header::{ACCEPT, USER_AGENT};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fs::{self, OpenOptions};
use std::io::{Cursor, Read, Write};
use std::path::{Component, Path, PathBuf};
use std::process::Stdio;
use tauri::{AppHandle, Manager};
use tokio::process::Command;
use zip::ZipArchive;

const PYTHON_VERSION: &str = "3.12";
const MAX_UV_DOWNLOAD_BYTES: usize = 100 * 1024 * 1024;
const MAX_TOOL_OUTPUT_BYTES: usize = 64 * 1024;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppError {
    pub code: &'static str,
    pub message: String,
}

impl AppError {
    fn new(code: &'static str, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
        }
    }
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ManagedEnvironment {
    language: String,
    version: String,
    manager_version: String,
    python_path: String,
    environment_path: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectRuntimeState {
    trusted: bool,
    python: Option<ManagedEnvironment>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompileResult {
    pdf_path: String,
    engine: String,
    diagnostics: String,
}

#[derive(Deserialize)]
struct UvRelease {
    tag_name: String,
    assets: Vec<UvAsset>,
}

#[derive(Deserialize)]
struct UvAsset {
    name: String,
    browser_download_url: String,
    digest: Option<String>,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AppSettings {
    latex_engine: String,
}

#[tauri::command]
pub fn get_latex_engine(app: AppHandle) -> Result<String, AppError> {
    let path = app_data_dir(&app)?.join("settings.json");
    if !path.exists() {
        return Ok("tectonic".to_owned());
    }
    let contents = fs::read_to_string(path).map_err(|error| {
        AppError::new(
            "SETTINGS_READ_FAILED",
            format!("Could not read PaperOS settings: {error}"),
        )
    })?;
    let settings: AppSettings = serde_json::from_str(&contents).map_err(|error| {
        AppError::new(
            "SETTINGS_INVALID",
            format!("PaperOS settings are invalid: {error}"),
        )
    })?;
    validate_engine(&settings.latex_engine)?;
    Ok(settings.latex_engine)
}

#[tauri::command]
pub fn set_latex_engine(app: AppHandle, engine: String) -> Result<(), AppError> {
    validate_engine(&engine)?;
    let path = app_data_dir(&app)?.join("settings.json");
    let settings = AppSettings {
        latex_engine: engine,
    };
    let contents = serde_json::to_vec(&settings).map_err(|error| {
        AppError::new(
            "SETTINGS_WRITE_FAILED",
            format!("Could not encode PaperOS settings: {error}"),
        )
    })?;
    fs::write(path, contents).map_err(|error| {
        AppError::new(
            "SETTINGS_WRITE_FAILED",
            format!("Could not save PaperOS settings: {error}"),
        )
    })
}

fn validate_engine(engine: &str) -> Result<(), AppError> {
    if matches!(engine, "tectonic" | "system-tex") {
        Ok(())
    } else {
        Err(AppError::new(
            "UNSUPPORTED_ENGINE",
            "Select Tectonic or the system TeX installation.",
        ))
    }
}

#[tauri::command]
pub fn trust_project(app: AppHandle, project_root: String) -> Result<(), AppError> {
    let root = canonical_project_root(&project_root)?;
    let trust_dir = app_data_dir(&app)?.join("trusted-projects");
    fs::create_dir_all(&trust_dir).map_err(|error| {
        AppError::new(
            "TRUST_STORAGE",
            format!("Could not prepare trust storage: {error}"),
        )
    })?;

    let marker = trust_dir.join(format!("{}.json", project_key(&root)));
    let mut file = match OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&marker)
    {
        Ok(file) => file,
        Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => return Ok(()),
        Err(error) => {
            return Err(AppError::new(
                "TRUST_STORAGE",
                format!("Could not save this project's trust decision: {error}"),
            ))
        }
    };
    file.write_all(b"{\"trusted\":true}\n").map_err(|error| {
        AppError::new(
            "TRUST_STORAGE",
            format!("Could not save this project's trust decision: {error}"),
        )
    })
}

#[tauri::command]
pub fn get_project_runtime_state(
    app: AppHandle,
    project_root: String,
) -> Result<ProjectRuntimeState, AppError> {
    let root = canonical_project_root(&project_root)?;
    let app_data = app_data_dir(&app)?;
    let key = project_key(&root);
    let trusted = app_data
        .join("trusted-projects")
        .join(format!("{key}.json"))
        .is_file();
    let record_path = app_data
        .join("project-runtimes")
        .join(format!("{key}-python.json"));
    let python = if record_path.exists() {
        let contents = fs::read_to_string(&record_path).map_err(|error| {
            AppError::new(
                "RUNTIME_RECORD_READ_FAILED",
                format!("Could not read the saved project runtime record: {error}"),
            )
        })?;
        let record: ManagedEnvironment = serde_json::from_str(&contents).map_err(|error| {
            AppError::new(
                "RUNTIME_RECORD_INVALID",
                format!("The saved project runtime record is invalid: {error}"),
            )
        })?;
        let environment = fs::canonicalize(&record.environment_path).map_err(|error| {
            AppError::new(
                "RUNTIME_MISSING",
                format!("The saved Python environment is no longer available: {error}"),
            )
        })?;
        let interpreter = fs::canonicalize(&record.python_path).map_err(|error| {
            AppError::new(
                "RUNTIME_MISSING",
                format!("The saved Python interpreter is no longer available: {error}"),
            )
        })?;
        if !environment.starts_with(&root)
            || !interpreter.starts_with(&root)
            || !interpreter.is_file()
        {
            return Err(AppError::new(
                "UNSAFE_PROJECT_PATH",
                "The saved Python runtime no longer resolves inside its project.",
            ));
        }
        Some(record)
    } else {
        None
    };
    Ok(ProjectRuntimeState { trusted, python })
}

#[tauri::command]
pub async fn install_managed_python(
    app: AppHandle,
    project_root: String,
    version: String,
) -> Result<ManagedEnvironment, AppError> {
    if version != PYTHON_VERSION {
        return Err(AppError::new(
            "UNSUPPORTED_VERSION",
            format!("Only Python {PYTHON_VERSION} is currently available in the runtime store."),
        ));
    }

    let root = canonical_project_root(&project_root)?;
    ensure_trusted(&app, &root)?;
    let local_dir = project_local_dir(&root)?;
    let python_dir = ensure_child_dir(&root, &local_dir.join("python"))?;
    let environments_dir = ensure_child_dir(&root, &local_dir.join("environments"))?;
    let cache_dir = ensure_child_dir(&root, &local_dir.join("uv-cache"))?;
    let environment_dir = environments_dir.join(format!("python-{PYTHON_VERSION}"));
    let uv_path = ensure_uv(&app).await?;

    let mut install_python = Command::new(&uv_path);
    install_python
        .args(["python", "install", PYTHON_VERSION])
        .env("UV_PYTHON_INSTALL_DIR", &python_dir)
        .env("UV_CACHE_DIR", &cache_dir)
        .env("UV_NO_PROGRESS", "1")
        .stdin(Stdio::null())
        .kill_on_drop(true);
    let install_output = install_python.output().await.map_err(|error| {
        AppError::new(
            "PYTHON_INSTALL_FAILED",
            format!("Could not start the Python runtime installer: {error}"),
        )
    })?;
    if !install_output.status.success() {
        return Err(AppError::new(
            "PYTHON_INSTALL_FAILED",
            format!(
                "Python {PYTHON_VERSION} could not be installed. {}",
                output_text(&install_output.stderr)
            ),
        ));
    }

    let mut find_python = Command::new(&uv_path);
    find_python
        .args(["python", "find", "--managed-python", PYTHON_VERSION])
        .env("UV_PYTHON_INSTALL_DIR", &python_dir)
        .env("UV_CACHE_DIR", &cache_dir)
        .stdin(Stdio::null())
        .kill_on_drop(true);
    let find_output = find_python.output().await.map_err(|error| {
        AppError::new(
            "PYTHON_INSTALL_FAILED",
            format!("Could not locate the downloaded Python runtime: {error}"),
        )
    })?;
    if !find_output.status.success() {
        return Err(AppError::new(
            "PYTHON_INSTALL_FAILED",
            format!(
                "Python {PYTHON_VERSION} installed, but its location could not be verified. {}",
                output_text(&find_output.stderr)
            ),
        ));
    }

    let python_path = String::from_utf8_lossy(&find_output.stdout)
        .trim()
        .to_owned();
    let python_path = PathBuf::from(python_path);
    let python_path = fs::canonicalize(&python_path).map_err(|error| {
        AppError::new(
            "PYTHON_INSTALL_FAILED",
            format!("The managed Python path is unavailable: {error}"),
        )
    })?;
    let python_root = fs::canonicalize(&python_dir).map_err(|error| {
        AppError::new(
            "PYTHON_INSTALL_FAILED",
            format!("Could not verify the Python install directory: {error}"),
        )
    })?;
    if !python_path.starts_with(&python_root) || !python_path.is_file() {
        return Err(AppError::new(
            "PYTHON_INSTALL_FAILED",
            "The Python runtime resolved outside this project's managed runtime directory.",
        ));
    }

    if environment_dir.exists() {
        return Err(AppError::new(
            "ENVIRONMENT_EXISTS",
            format!(
                "An environment already exists at .paperos/local/environments/python-{PYTHON_VERSION}; it was left unchanged."
            ),
        ));
    }
    ensure_child_dir(&root, &environment_dir)?;
    if let Err(error) = fs::remove_dir(&environment_dir) {
        return Err(AppError::new(
            "ENVIRONMENT_SETUP_FAILED",
            format!("Could not prepare the new environment directory: {error}"),
        ));
    }

    let mut create_environment = Command::new(&uv_path);
    create_environment
        .arg("venv")
        .arg("--python")
        .arg(&python_path)
        .arg(&environment_dir)
        .env("UV_PYTHON_INSTALL_DIR", &python_dir)
        .env("UV_CACHE_DIR", &cache_dir)
        .env("UV_NO_PROGRESS", "1")
        .stdin(Stdio::null())
        .kill_on_drop(true);
    let environment_output = create_environment.output().await.map_err(|error| {
        AppError::new(
            "ENVIRONMENT_SETUP_FAILED",
            format!("Could not create the isolated environment: {error}"),
        )
    })?;
    if !environment_output.status.success() {
        return Err(AppError::new(
            "ENVIRONMENT_SETUP_FAILED",
            format!(
                "Python was downloaded, but its project environment could not be created. {}",
                output_text(&environment_output.stderr)
            ),
        ));
    }

    let environment_python = environment_python_path(&environment_dir);
    let mut verify_environment = Command::new(&environment_python);
    verify_environment
        .arg("--version")
        .stdin(Stdio::null())
        .kill_on_drop(true);
    let verify_output = verify_environment.output().await.map_err(|error| {
        AppError::new(
            "ENVIRONMENT_SETUP_FAILED",
            format!("Could not verify the new Python environment: {error}"),
        )
    })?;
    if !verify_output.status.success() {
        return Err(AppError::new(
            "ENVIRONMENT_SETUP_FAILED",
            format!(
                "The isolated Python environment was created, but its interpreter failed verification. {}",
                output_text(&verify_output.stderr)
            ),
        ));
    }

    let environment_canonical = fs::canonicalize(&environment_dir).map_err(|error| {
        AppError::new(
            "ENVIRONMENT_SETUP_FAILED",
            format!("Could not verify the isolated environment path: {error}"),
        )
    })?;
    if !environment_canonical.starts_with(&root) {
        return Err(AppError::new(
            "UNSAFE_PROJECT_PATH",
            "The isolated environment resolved outside the selected project.",
        ));
    }

    let version_output = verify_output.stdout;
    let actual_version = String::from_utf8_lossy(&version_output).trim().to_owned();
    let manager_version = uv_version(&uv_path).await?;
    let environment = ManagedEnvironment {
        language: "Python".to_owned(),
        version: actual_version,
        manager_version,
        python_path: environment_python.to_string_lossy().into_owned(),
        environment_path: environment_canonical.to_string_lossy().into_owned(),
    };
    save_project_runtime(&app, &root, &environment)?;
    Ok(environment)
}

#[tauri::command]
pub async fn compile_document(
    app: AppHandle,
    project_root: String,
    source_path: String,
    engine: String,
) -> Result<CompileResult, AppError> {
    let root = canonical_project_root(&project_root)?;
    let source_relative = validated_tex_source_path(&source_path)?;

    let source = fs::canonicalize(root.join(&source_relative)).map_err(|error| {
        AppError::new(
            "DOCUMENT_NOT_FOUND",
            format!("Could not open the LaTeX source file: {error}"),
        )
    })?;
    if !source.starts_with(&root) || !source.is_file() {
        return Err(AppError::new(
            "UNSAFE_SOURCE_PATH",
            "The LaTeX source must be a file inside the selected project.",
        ));
    }

    let local_dir = project_local_dir(&root)?;
    let build_dir = ensure_child_dir(&root, &local_dir.join("build").join("latex"))?;
    let engine_name = engine.as_str();
    let (program, arguments) = match engine_name {
        "tectonic" => {
            let executable = find_tectonic(&app)?;
            (
                executable,
                vec![
                    "--untrusted".to_owned(),
                    "--synctex".to_owned(),
                    "--outdir".to_owned(),
                    ".paperos/local/build/latex".to_owned(),
                    source_relative.to_string_lossy().replace('\\', "/"),
                ],
            )
        }
        "system-tex" => (
            "latexmk".into(),
            vec![
                "-pdf".to_owned(),
                "-interaction=nonstopmode".to_owned(),
                "-halt-on-error".to_owned(),
                "-norc".to_owned(),
                "-outdir=.paperos/local/build/latex".to_owned(),
                "-pdflatex=pdflatex %O -no-shell-escape %S".to_owned(),
                "-xelatex=xelatex %O -no-shell-escape %S".to_owned(),
                source_relative.to_string_lossy().replace('\\', "/"),
            ],
        ),
        _ => {
            return Err(AppError::new(
                "UNSUPPORTED_ENGINE",
                "Select Tectonic or the system TeX installation in Settings.",
            ))
        }
    };

    let mut command = Command::new(program);
    command
        .args(arguments)
        .current_dir(&root)
        .stdin(Stdio::null())
        .kill_on_drop(true);
    let output = command.output().await.map_err(|error| {
        let message = if error.kind() == std::io::ErrorKind::NotFound {
            if engine_name == "tectonic" {
                "Tectonic is not installed. Build or install the Tectonic sidecar, or select system TeX in Settings.".to_owned()
            } else {
                "latexmk was not found. Install TeX Live or MiKTeX, then select system TeX in Settings.".to_owned()
            }
        } else {
            format!("Could not start the selected LaTeX engine: {error}")
        };
        AppError::new("ENGINE_UNAVAILABLE", message)
    })?;
    let diagnostics = format!(
        "{}{}",
        output_text(&output.stdout),
        output_text(&output.stderr)
    );
    if !output.status.success() {
        return Err(AppError::new(
            "COMPILE_FAILED",
            format!(
                "The LaTeX engine exited with {}.\n{diagnostics}",
                output.status
            ),
        ));
    }

    let stem = source.file_stem().ok_or_else(|| {
        AppError::new("INVALID_SOURCE_PATH", "The LaTeX source has no file name.")
    })?;
    let pdf_path = build_dir.join(stem).with_extension("pdf");
    let pdf_path = fs::canonicalize(&pdf_path).map_err(|error| {
        AppError::new(
            "COMPILE_FAILED",
            format!("The engine completed but did not produce a PDF: {error}\n{diagnostics}"),
        )
    })?;
    if !pdf_path.starts_with(&root) || !pdf_path.is_file() {
        return Err(AppError::new(
            "COMPILE_FAILED",
            "The engine produced an output outside the selected project.",
        ));
    }
    app.asset_protocol_scope()
        .allow_file(&pdf_path)
        .map_err(|error| {
            AppError::new(
                "PDF_PREVIEW_FAILED",
                format!("The compiled PDF could not be opened in the preview: {error}"),
            )
        })?;

    Ok(CompileResult {
        pdf_path: pdf_path.to_string_lossy().into_owned(),
        engine: engine_name.to_owned(),
        diagnostics,
    })
}

fn canonical_project_root(raw_path: &str) -> Result<PathBuf, AppError> {
    if raw_path.starts_with("\\\\") {
        return Err(AppError::new(
            "UNSAFE_PROJECT_PATH",
            "Network and device paths are not supported as project roots.",
        ));
    }
    let path = Path::new(raw_path);
    if !path.is_absolute() {
        return Err(AppError::new(
            "UNSAFE_PROJECT_PATH",
            "The project root must be an absolute path selected by the user.",
        ));
    }
    let canonical = fs::canonicalize(path).map_err(|error| {
        AppError::new(
            "PROJECT_NOT_FOUND",
            format!("Could not open the selected project folder: {error}"),
        )
    })?;
    if !canonical.is_dir() {
        return Err(AppError::new(
            "PROJECT_NOT_FOUND",
            "The selected project path is not a directory.",
        ));
    }
    Ok(canonical)
}

fn validated_tex_source_path(raw_path: &str) -> Result<PathBuf, AppError> {
    let path = Path::new(raw_path);
    if path.is_absolute()
        || path
            .components()
            .any(|part| !matches!(part, Component::Normal(_)))
        || path.extension().and_then(|extension| extension.to_str()) != Some("tex")
    {
        return Err(AppError::new(
            "INVALID_SOURCE_PATH",
            "Choose a project-relative .tex document without parent-directory segments.",
        ));
    }
    Ok(path.to_path_buf())
}

fn project_key(root: &Path) -> String {
    let value = root.to_string_lossy();
    let normalized = if cfg!(windows) {
        value.to_lowercase()
    } else {
        value.to_string()
    };
    hex::encode(Sha256::digest(normalized.as_bytes()))
}

fn app_data_dir(app: &AppHandle) -> Result<PathBuf, AppError> {
    let path = app.path().app_data_dir().map_err(|error| {
        AppError::new(
            "APP_STORAGE",
            format!("Could not locate PaperOS application storage: {error}"),
        )
    })?;
    fs::create_dir_all(&path).map_err(|error| {
        AppError::new(
            "APP_STORAGE",
            format!("Could not prepare PaperOS application storage: {error}"),
        )
    })?;
    Ok(path)
}

fn ensure_trusted(app: &AppHandle, root: &Path) -> Result<(), AppError> {
    let marker = app_data_dir(app)?
        .join("trusted-projects")
        .join(format!("{}.json", project_key(root)));
    if marker.is_file() {
        Ok(())
    } else {
        Err(AppError::new(
            "PROJECT_RESTRICTED",
            "Trust this project before downloading a runtime or installing dependencies.",
        ))
    }
}

fn save_project_runtime(
    app: &AppHandle,
    root: &Path,
    environment: &ManagedEnvironment,
) -> Result<(), AppError> {
    let records_dir = app_data_dir(app)?.join("project-runtimes");
    fs::create_dir_all(&records_dir).map_err(|error| {
        AppError::new(
            "RUNTIME_RECORD_WRITE_FAILED",
            format!("Python was installed, but its PaperOS runtime record could not be prepared: {error}"),
        )
    })?;
    let contents = serde_json::to_vec(environment).map_err(|error| {
        AppError::new(
            "RUNTIME_RECORD_WRITE_FAILED",
            format!("Python was installed, but its PaperOS runtime record could not be encoded: {error}"),
        )
    })?;
    let path = records_dir.join(format!("{}-python.json", project_key(root)));
    fs::write(path, contents).map_err(|error| {
        AppError::new(
            "RUNTIME_RECORD_WRITE_FAILED",
            format!(
                "Python was installed, but its PaperOS runtime record could not be saved: {error}"
            ),
        )
    })
}

fn project_local_dir(root: &Path) -> Result<PathBuf, AppError> {
    let path = root.join(".paperos").join("local");
    ensure_child_dir(root, &path)
}

fn ensure_child_dir(root: &Path, path: &Path) -> Result<PathBuf, AppError> {
    let relative = path.strip_prefix(root).map_err(|_| {
        AppError::new(
            "UNSAFE_PROJECT_PATH",
            "Project-local storage must remain inside the selected project.",
        )
    })?;
    if relative
        .components()
        .any(|component| !matches!(component, Component::Normal(_)))
    {
        return Err(AppError::new(
            "UNSAFE_PROJECT_PATH",
            "Project-local storage cannot contain traversal or prefix components.",
        ));
    }

    let mut current = root.to_path_buf();
    for component in relative.components() {
        let Component::Normal(name) = component else {
            return Err(AppError::new(
                "UNSAFE_PROJECT_PATH",
                "Project-local storage cannot contain traversal or prefix components.",
            ));
        };
        current.push(name);
        let canonical = match fs::canonicalize(&current) {
            Ok(canonical) => canonical,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
                fs::create_dir(&current).map_err(|error| {
                    AppError::new(
                        "PROJECT_STORAGE",
                        format!("Could not prepare project-local storage: {error}"),
                    )
                })?;
                fs::canonicalize(&current).map_err(|error| {
                    AppError::new(
                        "PROJECT_STORAGE",
                        format!("Could not verify project-local storage: {error}"),
                    )
                })?
            }
            Err(error) => {
                return Err(AppError::new(
                    "PROJECT_STORAGE",
                    format!("Could not verify project-local storage: {error}"),
                ))
            }
        };
        if !canonical.starts_with(root) {
            return Err(AppError::new(
                "UNSAFE_PROJECT_PATH",
                "Project-local storage resolves outside the selected project.",
            ));
        }
        if !canonical.is_dir() {
            return Err(AppError::new(
                "PROJECT_STORAGE",
                "Project-local storage contains a path that is not a directory.",
            ));
        }
        current = canonical;
    }
    Ok(current)
}

fn environment_python_path(environment: &Path) -> PathBuf {
    if cfg!(windows) {
        environment.join("Scripts").join("python.exe")
    } else {
        environment.join("bin").join("python")
    }
}

async fn ensure_uv(app: &AppHandle) -> Result<PathBuf, AppError> {
    let app_data = app_data_dir(app)?;
    let release_url = "https://api.github.com/repos/astral-sh/uv/releases/latest";
    let client = reqwest::Client::builder().build().map_err(|error| {
        AppError::new(
            "UV_DOWNLOAD_FAILED",
            format!("Could not initialize the runtime store: {error}"),
        )
    })?;
    let release = client
        .get(release_url)
        .header(USER_AGENT, "PaperOS")
        .header(ACCEPT, "application/vnd.github+json")
        .send()
        .await
        .and_then(reqwest::Response::error_for_status)
        .map_err(|error| {
            AppError::new(
                "UV_DOWNLOAD_FAILED",
                format!("Could not check for the Python runtime manager: {error}"),
            )
        })?
        .json::<UvRelease>()
        .await
        .map_err(|error| {
            AppError::new(
                "UV_DOWNLOAD_FAILED",
                format!("Could not read the runtime manager release information: {error}"),
            )
        })?;

    let asset_name = uv_asset_name()?;
    let asset = release
        .assets
        .iter()
        .find(|asset| asset.name == asset_name)
        .ok_or_else(|| AppError::new("UV_DOWNLOAD_FAILED", format!("The Python runtime manager does not publish a build for this platform ({asset_name}).")))?;
    let download_url = reqwest::Url::parse(&asset.browser_download_url).map_err(|error| {
        AppError::new(
            "UV_DOWNLOAD_FAILED",
            format!("The runtime manager release URL is invalid: {error}"),
        )
    })?;
    if download_url.scheme() != "https"
        || download_url.host_str() != Some("github.com")
        || !download_url
            .path()
            .starts_with("/astral-sh/uv/releases/download/")
    {
        return Err(AppError::new(
            "UV_DOWNLOAD_FAILED",
            "The runtime manager release points outside its verified GitHub release location.",
        ));
    }
    let expected_digest = asset.digest.as_deref().and_then(|digest| digest.strip_prefix("sha256:")).ok_or_else(|| {
        AppError::new(
            "UV_DOWNLOAD_FAILED",
            "The runtime manager release does not provide a SHA-256 digest; the download was stopped.",
        )
    })?;
    let release_dir = app_data
        .join("runtime-store")
        .join(safe_version(&release.tag_name));
    let executable = release_dir.join(if cfg!(windows) { "uv.exe" } else { "uv" });
    if executable.is_file() {
        return Ok(executable);
    }

    let mut response = client
        .get(&asset.browser_download_url)
        .header(USER_AGENT, "PaperOS")
        .send()
        .await
        .and_then(reqwest::Response::error_for_status)
        .map_err(|error| {
            AppError::new(
                "UV_DOWNLOAD_FAILED",
                format!("Could not download the Python runtime manager: {error}"),
            )
        })?;
    if response
        .content_length()
        .is_some_and(|length| length > MAX_UV_DOWNLOAD_BYTES as u64)
    {
        return Err(AppError::new(
            "UV_DOWNLOAD_FAILED",
            "The runtime manager download exceeded the 100 MB safety limit.",
        ));
    }
    let mut archive = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|error| {
        AppError::new(
            "UV_DOWNLOAD_FAILED",
            format!("Could not read the runtime manager download: {error}"),
        )
    })? {
        if archive.len().saturating_add(chunk.len()) > MAX_UV_DOWNLOAD_BYTES {
            return Err(AppError::new(
                "UV_DOWNLOAD_FAILED",
                "The runtime manager download exceeded the 100 MB safety limit.",
            ));
        }
        archive.extend_from_slice(&chunk);
    }
    let actual_digest = hex::encode(Sha256::digest(&archive));
    if !actual_digest.eq_ignore_ascii_case(expected_digest) {
        return Err(AppError::new(
            "UV_DOWNLOAD_FAILED",
            "The runtime manager download did not match the release SHA-256 digest.",
        ));
    }

    let uv_binary = extract_uv(&archive)?;
    fs::create_dir_all(&release_dir).map_err(|error| {
        AppError::new(
            "UV_DOWNLOAD_FAILED",
            format!("Could not prepare runtime manager storage: {error}"),
        )
    })?;
    let temporary_executable = release_dir.join(if cfg!(windows) {
        "uv.exe.tmp"
    } else {
        "uv.tmp"
    });
    fs::write(&temporary_executable, uv_binary).map_err(|error| {
        AppError::new(
            "UV_DOWNLOAD_FAILED",
            format!("Could not save the verified runtime manager: {error}"),
        )
    })?;
    fs::rename(&temporary_executable, &executable).map_err(|error| {
        AppError::new(
            "UV_DOWNLOAD_FAILED",
            format!("Could not activate the verified runtime manager: {error}"),
        )
    })?;
    Ok(executable)
}

fn safe_version(version: &str) -> String {
    version
        .chars()
        .filter(|character| {
            character.is_ascii_alphanumeric() || matches!(character, '.' | '-' | '_')
        })
        .collect()
}

fn extract_uv(archive: &[u8]) -> Result<Vec<u8>, AppError> {
    if archive.starts_with(&[0x1f, 0x8b]) {
        let mut tar = tar::Archive::new(GzDecoder::new(Cursor::new(archive)));
        let entries = tar.entries().map_err(|error| {
            AppError::new(
                "UV_DOWNLOAD_FAILED",
                format!("The runtime manager archive is invalid: {error}"),
            )
        })?;
        let expected_name = if cfg!(windows) { "uv.exe" } else { "uv" };
        for entry in entries {
            let mut entry = entry.map_err(|error| {
                AppError::new(
                    "UV_DOWNLOAD_FAILED",
                    format!("Could not read the runtime manager archive: {error}"),
                )
            })?;
            let is_uv = entry
                .path()
                .ok()
                .and_then(|path| {
                    path.file_name()
                        .map(|name| name.to_string_lossy().into_owned())
                })
                .is_some_and(|name| name == expected_name);
            if !is_uv {
                continue;
            }
            if entry.size() > MAX_UV_DOWNLOAD_BYTES as u64 {
                return Err(AppError::new(
                    "UV_DOWNLOAD_FAILED",
                    "The runtime manager executable exceeded the 100 MB safety limit.",
                ));
            }
            let mut executable = Vec::with_capacity(entry.size() as usize);
            entry.read_to_end(&mut executable).map_err(|error| {
                AppError::new(
                    "UV_DOWNLOAD_FAILED",
                    format!("Could not extract the runtime manager: {error}"),
                )
            })?;
            return Ok(executable);
        }
        return Err(AppError::new(
            "UV_DOWNLOAD_FAILED",
            format!("The runtime manager archive did not contain {expected_name}."),
        ));
    }
    let mut zip = ZipArchive::new(Cursor::new(archive)).map_err(|error| {
        AppError::new(
            "UV_DOWNLOAD_FAILED",
            format!("The runtime manager archive is invalid: {error}"),
        )
    })?;
    let expected_name = if cfg!(windows) { "uv.exe" } else { "uv" };
    for index in 0..zip.len() {
        let mut entry = zip.by_index(index).map_err(|error| {
            AppError::new(
                "UV_DOWNLOAD_FAILED",
                format!("Could not read the runtime manager archive: {error}"),
            )
        })?;
        if entry.name().replace('\\', "/").rsplit('/').next() != Some(expected_name) {
            continue;
        }
        if entry.size() > MAX_UV_DOWNLOAD_BYTES as u64 {
            return Err(AppError::new(
                "UV_DOWNLOAD_FAILED",
                "The runtime manager executable exceeded the 100 MB safety limit.",
            ));
        }
        let mut executable = Vec::with_capacity(entry.size() as usize);
        entry.read_to_end(&mut executable).map_err(|error| {
            AppError::new(
                "UV_DOWNLOAD_FAILED",
                format!("Could not extract the runtime manager: {error}"),
            )
        })?;
        return Ok(executable);
    }
    Err(AppError::new(
        "UV_DOWNLOAD_FAILED",
        format!("The runtime manager archive did not contain {expected_name}."),
    ))
}

fn uv_asset_name() -> Result<&'static str, AppError> {
    #[cfg(all(target_os = "windows", target_arch = "x86_64"))]
    {
        return Ok("uv-x86_64-pc-windows-msvc.zip");
    }
    #[cfg(all(target_os = "windows", target_arch = "aarch64"))]
    {
        return Ok("uv-aarch64-pc-windows-msvc.zip");
    }
    #[cfg(all(target_os = "macos", target_arch = "aarch64"))]
    {
        return Ok("uv-aarch64-apple-darwin.tar.gz");
    }
    #[cfg(all(target_os = "macos", target_arch = "x86_64"))]
    {
        return Ok("uv-x86_64-apple-darwin.tar.gz");
    }
    #[cfg(all(target_os = "linux", target_arch = "x86_64"))]
    {
        return Ok("uv-x86_64-unknown-linux-gnu.tar.gz");
    }
    #[cfg(all(target_os = "linux", target_arch = "aarch64"))]
    {
        return Ok("uv-aarch64-unknown-linux-gnu.tar.gz");
    }
    #[allow(unreachable_code)]
    Err(AppError::new(
        "UNSUPPORTED_PLATFORM",
        "The runtime store does not yet support this operating system and architecture.",
    ))
}

async fn uv_version(executable: &Path) -> Result<String, AppError> {
    let output = Command::new(executable)
        .arg("--version")
        .stdin(Stdio::null())
        .kill_on_drop(true)
        .output()
        .await
        .map_err(|error| {
            AppError::new(
                "UV_INSTALL_FAILED",
                format!("Could not verify the Python runtime manager: {error}"),
            )
        })?;
    if !output.status.success() {
        return Err(AppError::new(
            "UV_INSTALL_FAILED",
            format!(
                "The downloaded Python runtime manager could not be started: {}",
                output_text(&output.stderr)
            ),
        ));
    }
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_owned())
}

fn find_tectonic(app: &AppHandle) -> Result<String, AppError> {
    let binary_extension = if cfg!(windows) { ".exe" } else { "" };
    let sidecar_name = format!("tectonic-{}{binary_extension}", target_triple());
    if let Ok(resource_dir) = app.path().resource_dir() {
        let packaged = resource_dir.join(&sidecar_name);
        if packaged.is_file() {
            return Ok(packaged.to_string_lossy().into_owned());
        }
    }
    let development_binary = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("engine")
        .join("tectonic")
        .join("target")
        .join("release")
        .join(if cfg!(windows) {
            "tectonic.exe"
        } else {
            "tectonic"
        });
    if development_binary.is_file() {
        return Ok(development_binary.to_string_lossy().into_owned());
    }
    let local_engine = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("engine")
        .join("bin")
        .join(&sidecar_name);
    if local_engine.is_file() {
        return Ok(local_engine.to_string_lossy().into_owned());
    }
    Ok(if cfg!(windows) {
        "tectonic.exe".to_owned()
    } else {
        "tectonic".to_owned()
    })
}

fn target_triple() -> &'static str {
    #[cfg(all(target_os = "windows", target_arch = "x86_64"))]
    {
        return "x86_64-pc-windows-msvc";
    }
    #[cfg(all(target_os = "windows", target_arch = "aarch64"))]
    {
        return "aarch64-pc-windows-msvc";
    }
    #[cfg(all(target_os = "macos", target_arch = "x86_64"))]
    {
        return "x86_64-apple-darwin";
    }
    #[cfg(all(target_os = "macos", target_arch = "aarch64"))]
    {
        return "aarch64-apple-darwin";
    }
    #[cfg(all(target_os = "linux", target_arch = "x86_64"))]
    {
        return "x86_64-unknown-linux-gnu";
    }
    #[cfg(all(target_os = "linux", target_arch = "aarch64"))]
    {
        return "aarch64-unknown-linux-gnu";
    }
    #[allow(unreachable_code)]
    "unsupported"
}

fn output_text(bytes: &[u8]) -> String {
    let limit = bytes.len().min(MAX_TOOL_OUTPUT_BYTES);
    let value = String::from_utf8_lossy(&bytes[..limit]).trim().to_owned();
    if bytes.len() > limit {
        format!("{value}\n[Output truncated at 64 KB]")
    } else {
        value
    }
}

#[cfg(test)]
mod tests {
    use super::{ensure_child_dir, extract_uv, safe_version};
    use std::fs;
    use std::path::PathBuf;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temporary_project() -> (PathBuf, PathBuf) {
        let unique = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("system clock should be after the Unix epoch")
            .as_nanos();
        let base =
            std::env::temp_dir().join(format!("paperos-path-test-{}-{unique}", std::process::id()));
        let root = base.join("project");
        fs::create_dir_all(&root).expect("temporary project should be created");
        (
            base,
            fs::canonicalize(root).expect("temporary project should canonicalize"),
        )
    }

    #[test]
    fn release_version_is_safe_for_a_storage_path() {
        assert_eq!(safe_version("0.7.12-rc.1"), "0.7.12-rc.1");
        assert_eq!(safe_version("../../uv.exe"), "....uv.exe");
    }

    #[test]
    fn missing_uv_binary_is_reported() {
        let error = extract_uv(b"not a zip archive").expect_err("invalid archives must fail");
        assert_eq!(error.code, "UV_DOWNLOAD_FAILED");
    }

    #[test]
    fn project_storage_rejects_parent_traversal_without_creating_outside_directory() {
        let (base, root) = temporary_project();
        let outside = base.join("outside");
        let attempted = root.join("..").join("outside").join("local");

        let result = ensure_child_dir(&root, &attempted);
        let outside_was_created = outside.exists();
        fs::remove_dir_all(&base).expect("temporary project should be removed");

        assert_eq!(
            result.expect_err("parent traversal must be rejected").code,
            "UNSAFE_PROJECT_PATH"
        );
        assert!(
            !outside_was_created,
            "validation must happen before creating escaped directories"
        );
    }

    #[cfg(windows)]
    #[test]
    fn project_storage_rejects_junction_escape_before_creating_child() {
        use std::os::windows::fs::symlink_dir;

        let (base, root) = temporary_project();
        let outside = base.join("outside");
        fs::create_dir(&outside).expect("outside directory should be created");
        let junction = root.join(".paperos");
        symlink_dir(&outside, &junction).expect("directory junction should be created");

        let result = ensure_child_dir(&root, &junction.join("local"));
        let escaped_child_was_created = outside.join("local").exists();
        fs::remove_dir_all(&base).expect("temporary project should be removed");

        assert_eq!(
            result.expect_err("junction escape must be rejected").code,
            "UNSAFE_PROJECT_PATH"
        );
        assert!(
            !escaped_child_was_created,
            "validation must happen before following the junction"
        );
    }

    #[test]
    fn latex_source_path_requires_a_project_relative_tex_file() {
        assert_eq!(
            super::validated_tex_source_path("paper/main.tex")
                .expect("valid project-relative TeX path should be accepted"),
            PathBuf::from("paper/main.tex")
        );
        for path in ["../secret.tex", "paper/../../secret.tex", "paper/data.csv"] {
            assert_eq!(
                super::validated_tex_source_path(path)
                    .expect_err("unsafe or unsupported source path must be rejected")
                    .code,
                "INVALID_SOURCE_PATH",
                "unexpectedly accepted {path}"
            );
        }
    }
}
