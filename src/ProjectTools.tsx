type LatexEngine = "tectonic" | "system-tex";

type ManagedPython = {
  language: string;
  version: string;
  managerVersion: string;
  pythonPath: string;
  environmentPath: string;
};

type ProjectToolsProps = {
  view: "programming" | "settings";
  desktop: boolean;
  projectRoot: string | null;
  trusted: boolean;
  installing: boolean;
  installedPython: ManagedPython | null;
  engine: LatexEngine;
  error: string | null;
  notice: string | null;
  onDismissError: () => void;
  onOpenProject: () => void;
  onTrustProject: () => void;
  onInstallPython: () => void;
  onEngineChange: (engine: LatexEngine) => void;
};

function projectName(path: string | null) {
  return path?.split(/[\\/]/).filter(Boolean).at(-1) ?? null;
}

export default function ProjectTools({
  view,
  desktop,
  projectRoot,
  trusted,
  installing,
  installedPython,
  engine,
  error,
  notice,
  onDismissError,
  onOpenProject,
  onTrustProject,
  onInstallPython,
  onEngineChange,
}: ProjectToolsProps) {
  const name = projectName(projectRoot);

  return (
    <section className="tools-page" aria-label={view === "programming" ? "Programming" : "Settings"}>
      <div className="tools-page-heading">
        <div>
          <div className="tools-eyebrow">{view === "programming" ? "PROJECT ENVIRONMENT" : "PREFERENCES"}</div>
          <h1>{view === "programming" ? "Programming" : "Settings"}</h1>
          <p>
            {view === "programming"
              ? "Keep language runtimes and their environments inside the project."
              : "Choose how PaperOS compiles documents and prepares project environments."}
          </p>
        </div>
        {view === "programming" && (
          <button className="secondary-button" onClick={onOpenProject} disabled={!desktop}>
            {name ? "Change project folder" : "Choose project folder"}
          </button>
        )}
      </div>

      {!desktop && (
        <div className="tools-notice">
          <span className="status-dot neutral" />
          Native project folders and downloads are available in the PaperOS desktop app.
        </div>
      )}

      {notice && <div className="tools-notice" role="status">{notice}</div>}
      {error && (
        <div className="tools-error" role="alert">
          <span className="tools-error-mark" aria-hidden="true">!</span>
          <div className="tools-error-copy">
            <strong>That action couldn’t be completed</strong>
            <span>{error}</span>
          </div>
          <button className="tools-error-dismiss" onClick={onDismissError} aria-label="Dismiss error">
            Dismiss
          </button>
        </div>
      )}

      {view === "programming" ? (
        <div className="tools-content">
          <div className="project-context">
            <div className="context-label">Project folder</div>
            <div className="context-value">
              {name ?? "No project selected"}
              {name && <span className={`trust-chip ${trusted ? "trusted" : ""}`}>{trusted ? "Trusted" : "Restricted"}</span>}
            </div>
            <div className="context-path">
              {name
                ? `Runtime files will be stored in ${name}/.paperos/local/`
                : "Choose a folder before installing a runtime."}
            </div>
          </div>

          <div className="tools-section-title">
            <h2>Available languages</h2>
            <span>1 runtime</span>
          </div>

          <article className="runtime-card">
            <div className="runtime-heading">
              <span className="runtime-mark python-mark">Py</span>
              <div>
                <h3>Python</h3>
                <p>Managed runtime · isolated project environment</p>
              </div>
              <span className="runtime-version">3.12</span>
            </div>
            <div className="runtime-details">
              <div className="runtime-detail">
                <span>Interpreter</span>
                <code>.paperos/local/python/</code>
              </div>
              <div className="runtime-detail">
                <span>Environment</span>
                <code>.paperos/local/environments/python-3.12/</code>
              </div>
              <div className="runtime-detail">
                <span>Install source</span>
                <span>uv release · SHA-256 verified</span>
              </div>
            </div>
            <div className="runtime-footer">
              {installedPython ? (
                <div className="installed-state">
                  <span className="status-dot neutral" />
                  Installed · {installedPython.version}
                  <span className="manager-version">{installedPython.managerVersion}</span>
                </div>
              ) : installing ? (
                <div className="installing-state" role="status">
                  <span className="progress-line" />
                  Downloading and verifying Python 3.12…
                </div>
              ) : !projectRoot ? (
                <span className="runtime-hint">Choose a project folder to continue.</span>
              ) : !trusted ? (
                <>
                  <span className="runtime-hint">Trust is required before installing a runtime.</span>
                  <button className="secondary-button" onClick={onTrustProject}>Trust this project</button>
                </>
              ) : (
                <>
                  <span className="runtime-hint">Creates a Python 3.12 environment under this project.</span>
                  <button className="primary-button" onClick={onInstallPython} disabled={!desktop}>
                    Install in this project
                  </button>
                </>
              )}
            </div>
          </article>

          <p className="tools-footnote">
            The runtime store does not install third-party packages. Package installation will have a
            separate review step; project code is not sandboxed after trust.
          </p>
        </div>
      ) : (
        <div className="settings-content">
          <section className="settings-group" aria-labelledby="settings-latex">
            <h2 id="settings-latex">LaTeX</h2>
            <div className="setting-row">
              <div>
                <h3>Document engine</h3>
                <p>
                  Tectonic is the quick default. System TeX uses latexmk for projects that need
                  TeX Live or MiKTeX.
                </p>
              </div>
              <select
                aria-label="Document engine"
                value={engine}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === "tectonic" || value === "system-tex") {
                    onEngineChange(value);
                  }
                }}
              >
                <option value="tectonic">Tectonic · recommended</option>
                <option value="system-tex">System TeX · latexmk</option>
              </select>
            </div>
            <div className="setting-note">
              Shell escape stays disabled. Tectonic may fetch TeX packages on first compile; no
              engine starts without your compile action.
            </div>
          </section>

          <section className="settings-group" aria-labelledby="settings-programming">
            <h2 id="settings-programming">Programming &amp; environments</h2>
            <div className="setting-row">
              <div>
                <h3>Managed Python</h3>
                <p>
                  Python 3.12 is downloaded into each project’s .paperos/local directory. uv is
                  stored separately in PaperOS app data.
                </p>
              </div>
              <span className="setting-value">Python 3.12</span>
            </div>
            <div className="setting-note">
              Installs require a trusted project and a separate, explicit action. Existing system
              Python is not modified.
            </div>
          </section>

          <section className="settings-group" aria-labelledby="settings-appearance">
            <h2 id="settings-appearance">Appearance</h2>
            <div className="setting-row">
              <div>
                <h3>Theme</h3>
                <p>Switch between Paper and Graphite from the title bar.</p>
              </div>
              <span className="setting-value">Paper / Graphite</span>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
