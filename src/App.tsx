import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { basicSetup, EditorView } from "codemirror";
import { python } from "@codemirror/lang-python";
import { StreamLanguage } from "@codemirror/language";
import { stex } from "@codemirror/legacy-modes/mode/stex";
import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import appIconUrl from "../assets/paperos-app-icon-graphite.svg";
import logoUrl from "../assets/paperos-lockup.svg";
import { formatOperationError } from "./errorMessage";
import ProjectTools from "./ProjectTools";

const PdfPreview = lazy(() => import("./PdfPreview"));

type Theme = "paper" | "graphite";
type WorkspaceView = "editor" | "programming" | "settings";
type LatexEngine = "tectonic" | "system-tex";
type ManagedPython = {
  language: string;
  version: string;
  managerVersion: string;
  pythonPath: string;
  environmentPath: string;
};
type CompileResult = {
  pdfPath: string;
  engine: string;
  diagnostics: string;
};
type ProjectRuntimeState = {
  trusted: boolean;
  python: ManagedPython | null;
};
type FileItem = {
  name: string;
  type: "folder" | "file";
  depth: number;
  language?: string;
};

const files: FileItem[] = [
  { name: "paper", type: "folder", depth: 0 },
  { name: "main.tex", type: "file", depth: 1, language: "LaTeX" },
  { name: "results.tex", type: "file", depth: 1, language: "LaTeX" },
  { name: "src", type: "folder", depth: 0 },
  { name: "analyze.py", type: "file", depth: 1, language: "Python" },
  { name: "plot_results.py", type: "file", depth: 1, language: "Python" },
  { name: "data", type: "folder", depth: 0 },
  { name: "results.csv", type: "file", depth: 1, language: "CSV" },
  { name: "figures", type: "folder", depth: 0 },
  { name: "figure-01.pdf", type: "file", depth: 1, language: "PDF" },
  { name: "refs.bib", type: "file", depth: 0, language: "BibTeX" },
];

const initialDocuments: Record<string, string> = {
  "main.tex": [
    "\\documentclass[11pt]{article}",
    "\\usepackage{graphicx}",
    "\\usepackage{booktabs}",
    "\\usepackage[margin=1in]{geometry}",
    "",
    "\\title{A Bayesian Analysis of Field Observations}",
    "\\author{Research Group}",
    "\\date{\\today}",
    "",
    "\\begin{document}",
    "\\maketitle",
    "",
    "\\begin{abstract}",
    "We estimate treatment effects using a hierarchical model",
    "and report uncertainty with posterior intervals.",
    "\\end{abstract}",
    "",
    "\\section{Results}",
    "The posterior mean effect was 0.34 (95\\% CrI: 0.12, 0.57).",
    "Figure~\\ref{fig:posterior} shows the posterior distribution.",
    "",
    "\\begin{figure}[ht]",
    "  \\centering",
    "  \\includegraphics[width=0.78\\linewidth]",
    "    {../figures/figure-01.pdf}",
    "  \\caption{Posterior distribution of the treatment effect.}",
    "  \\label{fig:posterior}",
    "\\end{figure}",
    "",
    "\\end{document}",
  ].join("\n"),
  "analyze.py": [
    "from pathlib import Path",
    "",
    "import pandas as pd",
    "import matplotlib.pyplot as plt",
    "data = pd.read_csv(\"../data/results.csv\")",
    "estimate = data[\"effect\"].mean()",
    "lower, upper = data[\"effect\"].quantile([0.025, 0.975])",
    "",
    "print(f\"Posterior mean: {estimate:.2f}\")",
    "print(f\"95% interval: [{lower:.2f}, {upper:.2f}]\")",
    "",
    "figure_dir = Path(\"../figures\")",
    "figure_dir.mkdir(exist_ok=True)",
    "plt.savefig(figure_dir / \"figure-01.pdf\", bbox_inches=\"tight\")",
  ].join("\n"),
  "results.tex": [
    "\\section{Additional results}",
    "This sample file is available as a separate editor tab.",
  ].join("\n"),
  "plot_results.py": [
    "from pathlib import Path",
    "",
    "figure_dir = Path('../figures')",
    "print(f'Figures are written to {figure_dir.resolve()}')",
  ].join("\n"),
  "results.csv": "effect,group\n0.21,control\n0.34,treatment\n0.47,treatment",
  "refs.bib": [
    "@article{sample2024,",
    "  title = {A Sample Research Reference},",
    "  author = {Example, A.},",
    "  year = {2024}",
    "}",
  ].join("\n"),
};

const icons: Record<string, string> = {
  panel: "M4 5h16v14H4z M9 5v14",
  search: "m20 20-4.5-4.5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z",
  file: "M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10z M13 3v7h7",
  folder: "M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  chevron: "m9 18 6-6-6-6",
  down: "m6 9 6 6 6-6",
  close: "M18 6 6 18M6 6l12 12",
  plus: "M12 5v14M5 12h14",
  play: "m8 5 12 7-12 7z",
  git: "M8 6v12M16 6v5a3 3 0 0 1-3 3H8 M8 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM16 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  moon: "M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z",
  sun: "M12 3v2m0 14v2M5.64 5.64l1.42 1.42m9.88 9.88 1.42 1.42M3 12h2m14 0h2M5.64 18.36l1.42-1.42m9.88-9.88 1.42-1.42M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  terminal: "m4 17 6-6-6-6m8 14h8",
  warning: "M10.3 3.9 2.7 17a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0ZM12 9v4m0 4h.01",
  check: "m5 12 4 4L19 6",
  settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M3 12h2m14 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42",
  code: "m8 8-4 4 4 4m8-8 4 4-4 4m-3-11-2 14",
};

function Icon({
  name,
  size = 16,
}: {
  name: keyof typeof icons;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}

function App() {
  const desktop = isTauri();
  const [theme, setTheme] = useState<Theme>("paper");
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>("editor");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [expandedFolders, setExpandedFolders] = useState(
    () => new Set(["paper", "src", "data", "figures"]),
  );
  const [bottomOpen, setBottomOpen] = useState(true);
  const [activeFile, setActiveFile] = useState("main.tex");
  const [openFiles, setOpenFiles] = useState(["main.tex", "analyze.py"]);
  const [documents, setDocuments] = useState(initialDocuments);
  const [activePanel, setActivePanel] = useState<"Problems" | "Output" | "Terminal">(
    "Problems",
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [projectRoot, setProjectRoot] = useState<string | null>(null);
  const [trusted, setTrusted] = useState(false);
  const [installingPython, setInstallingPython] = useState(false);
  const [installedPython, setInstalledPython] = useState<ManagedPython | null>(null);
  const [latexEngine, setLatexEngine] = useState<LatexEngine>("tectonic");
  const [compiledPdf, setCompiledPdf] = useState<string | null>(null);
  const [compileLabel, setCompileLabel] = useState("No compile recorded");
  const [operationError, setOperationError] = useState<string | null>(null);
  const [operationNotice, setOperationNotice] = useState<string | null>(null);
  const [operationBusy, setOperationBusy] = useState(false);
  const [cursorPosition, setCursorPosition] = useState({ line: 1, column: 1 });
  const [cursorPositions, setCursorPositions] = useState<
    Record<string, { line: number; column: number }>
  >({});
  const fileFilterRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!icon) {
      icon = document.createElement("link");
      icon.rel = "icon";
      document.head.append(icon);
    }
    icon.href = appIconUrl;
    icon.type = "image/svg+xml";
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (!desktop) return;
    void invoke<LatexEngine>("get_latex_engine")
      .then(setLatexEngine)
      .catch((cause: unknown) => setOperationError(formatOperationError(cause)));
  }, [desktop]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === "b") {
        event.preventDefault();
        setSidebarOpen((value) => !value);
      } else if (mod && event.key.toLowerCase() === "j") {
        event.preventDefault();
        setWorkspaceView("editor");
        setBottomOpen((value) => !value);
      } else if (mod && !event.shiftKey && event.key.toLowerCase() === "p") {
        event.preventDefault();
        setWorkspaceView("editor");
        setSidebarOpen(true);
        window.setTimeout(() => fileFilterRef.current?.focus(), 0);
      } else if (mod && event.shiftKey && event.key.toLowerCase() === "p") {
        event.preventDefault();
        setPaletteQuery("");
        setPaletteOpen((value) => !value);
      } else if (event.key === "Escape") {
        setPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filteredFiles = useMemo(() => {
    const query = filter.trim().toLowerCase();
    let parent: string | null = null;
    return files.filter((file, index) => {
      if (file.depth === 0) {
        parent = file.type === "folder" ? file.name : null;
        if (!query) return true;
        const nextFolderOffset = files
          .slice(index + 1)
          .findIndex((child) => child.depth === 0);
        const children = files.slice(
          index + 1,
          nextFolderOffset === -1 ? undefined : index + 1 + nextFolderOffset,
        );
        const hasMatchingChild = children.some((child) =>
          child.name.toLowerCase().includes(query),
        );
        return file.name.toLowerCase().includes(query) || hasMatchingChild;
      }
      return (
        (!parent || expandedFolders.has(parent) || Boolean(query)) &&
        (!query || file.name.toLowerCase().includes(query))
      );
    });
  }, [expandedFolders, filter]);
  const activeLanguage = files.find((file) => file.name === activeFile)?.language ?? "Text";
  const activeParent = activeFile.endsWith(".tex")
    ? "paper"
    : activeFile.endsWith(".py")
      ? "src"
      : activeFile.endsWith(".csv")
        ? "data"
        : activeFile.endsWith(".pdf")
          ? "figures"
          : "";
  const openFile = (fileName: string) => {
    setActiveFile(fileName);
    setCursorPosition(cursorPositions[fileName] ?? { line: 1, column: 1 });
    setOpenFiles((current) =>
      current.includes(fileName) ? current : [...current, fileName],
    );
  };

  const closeFile = (fileName: string) => {
    if (openFiles.length <= 1) return;
    const closingIndex = openFiles.indexOf(fileName);
    const remaining = openFiles.filter((item) => item !== fileName);
    setOpenFiles(remaining);
    if (activeFile === fileName) {
      setActiveFile(remaining[Math.max(0, closingIndex - 1)]);
    }
  };

  const runPaletteCommand = (command: string) => {
    if (command.startsWith("open:")) {
      openFile(command.slice(5));
      setWorkspaceView("editor");
    } else if (command === "compile") {
      void compileMainDocument();
    } else if (command === "explorer") {
      setWorkspaceView("editor");
      setSidebarOpen((value) => !value);
    } else if (command === "programming") {
      setWorkspaceView("programming");
    } else if (command === "settings") {
      setWorkspaceView("settings");
    }
    setPaletteOpen(false);
  };

  const paletteCommands = useMemo(() => {
    const commands = [
      ...files
        .filter((file) => file.type === "file")
        .map((file) => ({
          id: `open:${file.name}`,
          label: `Open ${file.name}`,
          detail: file.language ?? "Text",
        })),
      { id: "compile", label: "Compile main document", detail: "LaTeX" },
      { id: "explorer", label: "Toggle explorer", detail: "View" },
      { id: "programming", label: "Open programming settings", detail: "View" },
      { id: "settings", label: "Open settings", detail: "View" },
    ];
    const query = paletteQuery.trim().toLowerCase();
    return commands.filter((command) =>
      `${command.label} ${command.detail}`.toLowerCase().includes(query),
    );
  }, [paletteQuery]);

  const openProjectFolder = async () => {
    setOperationError(null);
    setOperationNotice(null);
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: "Choose a project folder for PaperOS",
      });
      if (typeof selected !== "string") return;
      setProjectRoot(selected);
      setTrusted(false);
      setInstalledPython(null);
      setCompiledPdf(null);
      setCompileLabel("No compile recorded");
      setOperationNotice("Project folder selected. Its files are not yet loaded into the editor.");
      const state = await invoke<ProjectRuntimeState>("get_project_runtime_state", {
        projectRoot: selected,
      });
      setTrusted(state.trusted);
      setInstalledPython(state.python);
      if (state.trusted) {
        setOperationNotice("Project trust was restored from PaperOS app data.");
      }
    } catch (cause: unknown) {
      setOperationNotice(null);
      setOperationError(formatOperationError(cause));
    }
  };

  const trustProject = async () => {
    if (!projectRoot) return;
    setOperationError(null);
    setOperationNotice(null);
    try {
      await invoke("trust_project", { projectRoot });
      setTrusted(true);
      setOperationNotice("Project trust is stored in PaperOS app data, not in the project folder.");
    } catch (cause: unknown) {
      setOperationError(formatOperationError(cause));
    }
  };

  const installPython = async () => {
    if (!projectRoot || !trusted || installingPython) return;
    setInstallingPython(true);
    setOperationError(null);
    setOperationNotice("Downloading and verifying the Python runtime manager, then preparing Python 3.12.");
    try {
      const environment = await invoke<ManagedPython>("install_managed_python", {
        projectRoot,
        version: "3.12",
      });
      setInstalledPython(environment);
      setOperationNotice(`Installed ${environment.version} in this project's isolated environment.`);
    } catch (cause: unknown) {
      setOperationError(formatOperationError(cause));
      setOperationNotice(null);
    } finally {
      setInstallingPython(false);
    }
  };

  const changeLatexEngine = async (engine: LatexEngine) => {
    setOperationError(null);
    setOperationNotice(null);
    if (desktop) {
      try {
        await invoke("set_latex_engine", { engine });
      } catch (cause: unknown) {
        setOperationError(formatOperationError(cause));
        return;
      }
    }
    setLatexEngine(engine);
  };

  const compileMainDocument = async () => {
    if (!projectRoot || operationBusy) return;
    setOperationBusy(true);
    setOperationError(null);
    setOperationNotice(null);
    setBottomOpen(true);
    setActivePanel("Output");
    try {
      const result = await invoke<CompileResult>("compile_document", {
        projectRoot,
        sourcePath: "paper/main.tex",
        engine: latexEngine,
      });
      setCompiledPdf(convertFileSrc(result.pdfPath));
      setCompileLabel(`Compiled with ${result.engine === "tectonic" ? "Tectonic" : "system TeX"}`);
      setOperationNotice(
        `Compiled from the project’s on-disk paper/main.tex. ${result.diagnostics || "Compilation completed."}`,
      );
    } catch (cause: unknown) {
      setCompiledPdf(null);
      setCompileLabel("Compile failed");
      setOperationError(formatOperationError(cause));
    } finally {
      setOperationBusy(false);
    }
  };

  return (
    <main className="app-shell">
      <header className="titlebar">
        <div className="titlebar-title">
          {theme === "paper" ? (
            <img className="titlebar-logo" src={logoUrl} alt="PaperOS" />
          ) : (
            <>
              <img className="titlebar-logo titlebar-logo-graphite" src={appIconUrl} alt="" />
              <span className="titlebar-brand-name">PaperOS</span>
            </>
          )}
          <span className="titlebar-divider">/</span>
          <span className="project-name">{projectRoot ? projectName(projectRoot) : "Example Study"}</span>
          <span className="restricted-badge">{trusted ? "Trusted" : "Restricted"}</span>
        </div>
        <div className="titlebar-actions">
          <button
            className="icon-button"
            aria-label="Toggle theme"
            title={`Switch to ${theme === "paper" ? "Graphite" : "Paper"} theme`}
            onClick={() => setTheme(theme === "paper" ? "graphite" : "paper")}
          >
            <Icon name={theme === "paper" ? "moon" : "sun"} />
          </button>
        </div>
      </header>

      <div className="workspace">
        <nav className="activity-bar" aria-label="Workspace navigation">
          <button
            className={`activity-button ${workspaceView === "editor" && sidebarOpen ? "selected" : ""}`}
            aria-label="Explorer"
            title="Explorer (Ctrl+B)"
            onClick={() => {
              if (workspaceView !== "editor") {
                setWorkspaceView("editor");
                setSidebarOpen(true);
              } else {
                setSidebarOpen((value) => !value);
              }
            }}
          >
            <Icon name="panel" size={18} />
          </button>
          <button
            className={`activity-button ${workspaceView === "editor" && filter ? "selected" : ""}`}
            aria-label="Search files"
            title="Search files (Ctrl+P)"
            onClick={() => {
              setWorkspaceView("editor");
              setSidebarOpen(true);
              window.setTimeout(() => fileFilterRef.current?.focus(), 0);
            }}
          >
            <Icon name="search" size={18} />
          </button>
          <button
            className="activity-button"
            aria-label="Source control unavailable"
            title="Git integration is planned, but not available in this slice"
            disabled
          >
            <Icon name="git" size={18} />
          </button>
          <button
            className={`activity-button ${workspaceView === "programming" ? "selected" : ""}`}
            aria-label="Programming"
            title="Programming"
            onClick={() => setWorkspaceView("programming")}
          >
            <Icon name="code" size={18} />
          </button>
          <div className="activity-spacer" />
          <button
            className={`activity-button ${workspaceView === "settings" ? "selected" : ""}`}
            aria-label="Settings"
            title="Settings"
            onClick={() => setWorkspaceView("settings")}
          >
            <Icon name="settings" size={18} />
          </button>
          <button
            className="activity-button theme-activity"
            aria-label="Toggle theme"
            onClick={() => setTheme(theme === "paper" ? "graphite" : "paper")}
          >
            <Icon name={theme === "paper" ? "moon" : "sun"} size={18} />
          </button>
        </nav>

        {sidebarOpen && (
          <aside className="sidebar" aria-label="Project explorer">
            <div className="section-heading">
              <span>Explorer</span>
            </div>
            <button
              className="project-root"
              onClick={() => void openProjectFolder()}
              title={desktop ? "Choose a project folder" : "Project folders are available in the PaperOS desktop app"}
              disabled={!desktop}
            >
              <Icon name="down" size={14} />
              <span>SAMPLE WORKSPACE</span>
              <span className="root-actions">Choose folder</span>
            </button>
            <label className="file-filter">
              <Icon name="search" size={14} />
              <input
                ref={fileFilterRef}
                aria-label="Filter files"
                placeholder="Filter files"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              />
              <kbd>Ctrl P</kbd>
            </label>
            <div className="file-tree" role="tree" aria-label="Project files">
              {filteredFiles.map((file) => (
                <button
                  className={`tree-row ${activeFile === file.name ? "active" : ""} ${
                    file.type === "folder" ? "folder-row" : ""
                  }`}
                  key={file.name}
                  style={{ paddingLeft: `${12 + file.depth * 14}px` }}
                  role="treeitem"
                  aria-selected={activeFile === file.name}
                  aria-expanded={file.type === "folder" ? expandedFolders.has(file.name) : undefined}
                  onClick={() => {
                    if (file.type === "file") {
                      openFile(file.name);
                    } else {
                      setExpandedFolders((current) => {
                        const next = new Set(current);
                        if (next.has(file.name)) next.delete(file.name);
                        else next.add(file.name);
                        return next;
                      });
                    }
                  }}
                >
                  {file.type === "folder" ? (
                    <>
                      <span className={`folder-chevron ${expandedFolders.has(file.name) ? "expanded" : ""}`}>
                        <Icon name="chevron" size={13} />
                      </span>
                      <Icon name="folder" size={14} />
                    </>
                  ) : (
                    <FileGlyph language={file.language ?? ""} />
                  )}
                  <span>{file.name}</span>
                  {file.name === "figure-01.pdf" && <span className="tree-state">○</span>}
                </button>
              ))}
              {filteredFiles.length === 0 && (
                <div className="empty-filter">No files match “{filter}”</div>
              )}
            </div>
            <div className="sidebar-footer">
              <div className="trust-title">
                <span className={`status-dot ${trusted ? "idle" : "neutral"}`} />
                {trusted ? "Project is trusted" : "Project is restricted"}
              </div>
              <p>
                {projectRoot
                  ? "The selected folder is not loaded into this sample explorer yet."
                  : trusted
                  ? "Runtime installs are enabled for the selected project."
                  : "Scripts and runtime installs need explicit project trust."}
              </p>
              <button className="text-button" onClick={() => setWorkspaceView("programming")}>
                Review programming settings
              </button>
            </div>
          </aside>
        )}

        <section className="main-area" aria-label={workspaceView === "editor" ? "Editor workspace" : workspaceView === "programming" ? "Programming" : "Settings"}>
          <div className="editor-workspace" hidden={workspaceView !== "editor"}>
            <>
          <div className="editor-tabs">
            <div className="tab-list" role="tablist" aria-label="Open files">
              {openFiles.map((file) => (
                <div className={`editor-tab-wrap ${activeFile === file ? "active" : ""}`} key={file}>
                  <button
                    className={`editor-tab ${activeFile === file ? "active" : ""}`}
                    role="tab"
                    aria-selected={activeFile === file}
                    onClick={() => openFile(file)}
                  >
                    <FileGlyph language={files.find((item) => item.name === file)?.language ?? "Text"} />
                    <span>{file}</span>
                  </button>
                  <button
                    className="tab-close"
                    type="button"
                    aria-label={`Close ${file}`}
                    title={`Close ${file}`}
                    disabled={openFiles.length <= 1}
                    onClick={() => closeFile(file)}
                  >
                    <Icon name="close" size={12} />
                  </button>
                </div>
              ))}
            </div>
            <div className="tab-tools">
              <button
                className="icon-button compact"
                aria-label="Compile main LaTeX document"
                title={desktop && projectRoot ? "Compile paper/main.tex from disk" : "Open a project in the PaperOS desktop app to compile"}
                disabled={!desktop || !projectRoot || operationBusy}
                onClick={() => void compileMainDocument()}
              >
                <Icon name={operationBusy ? "terminal" : "play"} size={15} />
              </button>
            </div>
          </div>

          <div className="breadcrumb">
            {activeParent && (
              <>
                <span>{activeParent}</span>
                <Icon name="chevron" size={12} />
              </>
            )}
            <span className="breadcrumb-current">{activeFile}</span>
            <span className="breadcrumb-spacer" />
            <span className="breadcrumb-label">{activeLanguage}</span>
          </div>

          <div className="editor-and-preview">
            <section className="code-pane" aria-label={`${activeFile} source editor`}>
              {activeLanguage === "PDF" && (
                <div className="editor-placeholder">
                  <span className="preview-file-icon">PDF</span>
                  <p>PDF files are preview-only in this sample workspace.</p>
                </div>
              )}
              {openFiles.map((fileName) => (
                <div
                  className="tab-editor"
                  hidden={fileName !== activeFile || activeLanguage === "PDF"}
                  key={fileName}
                >
                  <CodeEditor
                    fileName={fileName}
                    value={documents[fileName] ?? ""}
                    onChange={(value) =>
                      setDocuments((current) => ({ ...current, [fileName]: value }))
                    }
                    onCursorChange={(line, column) => {
                      setCursorPositions((current) => ({
                        ...current,
                        [fileName]: { line, column },
                      }));
                      if (fileName === activeFile) setCursorPosition({ line, column });
                    }}
                  />
                </div>
              ))}
              <div className="editor-footer">
                <span>UTF-8</span>
                <span>{activeLanguage}</span>
                <span>Spaces: 2</span>
              </div>
            </section>

            <section
              className="preview-pane"
              aria-label={compiledPdf ? "Compiled PDF preview" : "Sample PDF preview, not compiled"}
            >
              <div className="preview-heading">
                <div className="preview-title">
                  <span className="preview-file-icon">PDF</span>
                  <span>{compiledPdf ? "Compiled PDF" : "Sample PDF · not compiled"}</span>
                </div>
                {!compiledPdf && <span className="preview-page">1 / 4</span>}
              </div>
              <div className="pdf-bench">
                {compiledPdf ? (
                  <Suspense fallback={<div className="output-empty">Loading PDF viewer…</div>}>
                    <PdfPreview source={compiledPdf} />
                  </Suspense>
                ) : (
                <article className="paper-page">
                  <div className="paper-kicker">RESEARCH ARTICLE</div>
                  <h1>A Bayesian Analysis of Field Observations</h1>
                  <div className="paper-author">Research Group</div>
                  <div className="paper-rule" />
                  <h2>Abstract</h2>
                  <p>
                    We estimate treatment effects using a hierarchical model and report
                    uncertainty with posterior intervals. Our analysis combines field
                    observations with prior information to produce calibrated estimates.
                  </p>
                  <h2>1. Results</h2>
                  <p>
                    The posterior mean effect was 0.34 (95% CrI: 0.12, 0.57). Figure 1
                    shows the posterior distribution.
                  </p>
                  <div className="chart" aria-label="Posterior distribution figure preview">
                    <div className="chart-y-label">Density</div>
                    <div className="chart-area">
                      <div className="chart-grid" />
                      <svg viewBox="0 0 240 88" role="img" aria-label="Distribution curve">
                        <path
                          d="M4 82 C34 81 42 77 61 64 C81 50 94 18 119 12 C145 6 158 35 174 55 C191 75 210 81 236 82"
                          fill="none"
                          stroke="var(--accent)"
                          strokeWidth="2"
                        />
                        <path
                          d="M4 82 C34 81 42 77 61 64 C81 50 94 18 119 12 C145 6 158 35 174 55 C191 75 210 81 236 82 L236 86 L4 86Z"
                          fill="var(--accent-tint)"
                        />
                        <line x1="120" y1="12" x2="120" y2="84" stroke="var(--border-strong)" strokeDasharray="3 3" />
                      </svg>
                      <div className="chart-x-labels">
                        <span>-0.5</span><span>0</span><span>0.5</span><span>1.0</span>
                      </div>
                    </div>
                  </div>
                  <p className="figure-caption">
                    Figure 1. Posterior distribution of the treatment effect.
                  </p>
                  <div className="paper-placeholder-lines" aria-hidden="true">
                    <span /><span /><span /><span />
                  </div>
                  <div className="page-number">1</div>
                </article>
                )}
              </div>
            </section>
          </div>

          {bottomOpen && workspaceView === "editor" && (
            <section className="bottom-panel" aria-label="Output and diagnostics">
              <div className="panel-heading">
                <div className="panel-tabs" role="tablist" aria-label="Bottom panel views">
                  {(["Problems", "Output", "Terminal"] as const).map((panel) => (
                    <button
                      className={`panel-tab ${activePanel === panel ? "active" : ""}`}
                      key={panel}
                      role="tab"
                      aria-selected={activePanel === panel}
                      onClick={() => setActivePanel(panel)}
                    >
                      {panel}
                      {panel === "Problems" && (
                        <span className="problem-count">{operationError ? "1" : "0"}</span>
                      )}
                    </button>
                  ))}
                </div>
                <div className="panel-controls">
                  <button
                    className="icon-button compact"
                    aria-label="Clear output and diagnostics"
                    onClick={() => {
                      setOperationError(null);
                      setOperationNotice(null);
                    }}
                  >
                    <Icon name="close" size={14} />
                  </button>
                  <button
                    className="icon-button compact"
                    aria-label="Close panel"
                    onClick={() => setBottomOpen(false)}
                  >
                    <Icon name="close" />
                  </button>
                </div>
              </div>
              <div className="panel-content" role="tabpanel">
                {activePanel === "Problems" ? (
                  operationError ? (
                    <div className="problem-row">
                      <Icon name="warning" size={15} />
                      <span>{operationError}</span>
                    </div>
                  ) : (
                    <div className="output-empty">No diagnostics have been reported in this session.</div>
                  )
                ) : activePanel === "Output" ? (
                  <div className="panel-output">
                    {operationNotice && <pre className="operation-output">{operationNotice}</pre>}
                    {operationError && <pre className="operation-error">{operationError}</pre>}
                    {!operationNotice && !operationError && (
                      <div className="output-empty">No compile or run has been recorded in this session.</div>
                    )}
                  </div>
                ) : (
                  <div className="output-empty">Terminal access is not available in this app slice.</div>
                )}
              </div>
            </section>
          )}
            </>
          </div>
          <div className="tools-workspace" hidden={workspaceView === "editor"}>
            <ProjectTools
              view={workspaceView === "settings" ? "settings" : "programming"}
              desktop={desktop}
              projectRoot={projectRoot}
              trusted={trusted}
              installing={installingPython}
              installedPython={installedPython}
              engine={latexEngine}
              error={operationError}
              notice={operationNotice}
              onDismissError={() => setOperationError(null)}
              onOpenProject={() => void openProjectFolder()}
              onTrustProject={() => void trustProject()}
              onInstallPython={() => void installPython()}
              onEngineChange={(engine) => void changeLatexEngine(engine)}
            />
          </div>
        </section>
      </div>

      <footer className="statusbar">
        <span className="status-item status-branch">
          <Icon name="git" size={13} />
          <span>No Git repository</span>
        </span>
        <span className="status-item status-python">
          <span className="status-dot neutral" />
          <span>{installedPython?.version ?? "Python unavailable"}</span>
        </span>
        <span className="status-item status-muted status-compile">{compileLabel}</span>
        <button
          className="status-item status-job"
          onClick={() => {
            setWorkspaceView("editor");
            setActivePanel("Output");
            setBottomOpen(true);
          }}
          aria-label="Show operation output"
        >
          <span className={`status-dot ${operationBusy ? "busy" : "idle"}`} />
          <span>{operationBusy ? "Compiling" : "Idle"}</span>
        </button>
        <button
          className="status-item"
          onClick={() => {
            setWorkspaceView("editor");
            setBottomOpen(true);
            setActivePanel("Problems");
          }}
        >
          <Icon name="warning" size={13} />
          <span>{operationError ? "1 issue" : "0 problems"}</span>
        </button>
        <span className="status-spacer" />
        <span className="status-item status-privacy">
          <span className="privacy-glyph">◇</span>
          <span>Private</span>
        </span>
        <span className="status-item status-cursor">Ln {cursorPosition.line}, Col {cursorPosition.column}</span>
        <button
          className="status-item status-panel-toggle"
          aria-label={bottomOpen ? "Hide bottom panel" : "Show bottom panel"}
            onClick={() => {
              if (workspaceView !== "editor") {
                setWorkspaceView("editor");
                setBottomOpen(true);
              } else {
                setBottomOpen((value) => !value);
              }
            }}
        >
          <Icon name="terminal" size={13} />
        </button>
      </footer>

      {!bottomOpen && (
        <button
          className="reopen-panel"
          onClick={() => {
            setWorkspaceView("editor");
            setBottomOpen(true);
          }}
        >
          <Icon name="terminal" size={14} /> Show panel
        </button>
      )}

      {paletteOpen && (
        <div className="palette-backdrop" role="presentation" onMouseDown={() => setPaletteOpen(false)}>
          <section
            className="command-palette"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="palette-input-row">
              <Icon name="search" size={17} />
              <input
                autoFocus
                aria-label="Search commands and sample files"
                placeholder="Type a command or search files"
                value={paletteQuery}
                onChange={(event) => setPaletteQuery(event.target.value)}
                onKeyDown={(event) => {
                  const command = paletteCommands[0];
                  const canRun =
                    command?.id !== "compile" || (desktop && Boolean(projectRoot) && !operationBusy);
                  if (event.key === "Enter" && command && canRun) {
                    runPaletteCommand(command.id);
                  }
                }}
              />
              <kbd>Esc</kbd>
            </div>
            <div className="palette-section-label">COMMANDS &amp; SAMPLE FILES</div>
            {paletteCommands.length ? (
              paletteCommands.map((command) => (
                <button
                  className="palette-option"
                  key={command.id}
                  disabled={
                    command.id === "compile" &&
                    (!desktop || !projectRoot || operationBusy)
                  }
                  onClick={() => runPaletteCommand(command.id)}
                >
                  {command.id.startsWith("open:") ? (
                    <FileGlyph language={files.find((file) => file.name === command.id.slice(5))?.language ?? "Text"} />
                  ) : command.id === "compile" ? (
                    <Icon name="play" size={15} />
                  ) : command.id === "explorer" ? (
                    <Icon name="panel" size={15} />
                  ) : command.id === "programming" ? (
                    <Icon name="code" size={15} />
                  ) : (
                    <Icon name="settings" size={15} />
                  )}
                  {command.label}
                  <kbd>{command.detail}</kbd>
                </button>
              ))
            ) : (
              <div className="palette-empty">No commands or sample files match “{paletteQuery}”.</div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

function projectName(path: string) {
  return path.split(/[\\/]/).filter(Boolean).at(-1) ?? "Project";
}

function FileGlyph({ language }: { language: string }) {
  const extension = language === "LaTeX" ? "tex" : language === "Python" ? "py" :
    language === "CSV" ? "csv" : language === "PDF" ? "pdf" : "bib";
  return <span className={`file-glyph glyph-${extension}`} aria-hidden="true">{extension}</span>;
}

function CodeEditor({
  fileName,
  value,
  onChange,
  onCursorChange,
}: {
  fileName: string;
  value: string;
  onChange: (value: string) => void;
  onCursorChange: (line: number, column: number) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  const onCursorChangeRef = useRef(onCursorChange);
  onChangeRef.current = onChange;
  onCursorChangeRef.current = onCursorChange;

  useEffect(() => {
    if (!host.current) return;
    const language = fileName.endsWith(".py")
      ? python()
      : fileName.endsWith(".tex")
        ? StreamLanguage.define(stex)
        : [];
    const themeExtension = EditorView.theme({
      "&": {
        height: "100%",
        backgroundColor: "var(--bg-editor)",
        color: "var(--text-1)",
        fontSize: "12px",
      },
      ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "20px" },
      ".cm-gutters": {
        border: "none",
        backgroundColor: "var(--bg-editor)",
        color: "var(--text-3)",
      },
      ".cm-activeLineGutter": { backgroundColor: "var(--bg-hover)" },
      ".cm-activeLine": { backgroundColor: "var(--bg-hover)" },
      ".cm-cursor": { borderLeftColor: "var(--accent)" },
      ".cm-selectionBackground": { backgroundColor: "var(--selection) !important" },
      "&.cm-focused .cm-selectionBackground": {
        backgroundColor: "var(--selection) !important",
      },
    });
    const view = new EditorView({
      doc: value,
      extensions: [
        basicSetup,
        language,
        themeExtension,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) onChangeRef.current(update.state.doc.toString());
          if (update.docChanged || update.selectionSet) {
            const line = update.state.doc.lineAt(update.state.selection.main.head);
            onCursorChangeRef.current(line.number, update.state.selection.main.head - line.from + 1);
          }
        }),
      ],
      parent: host.current,
    });
    onCursorChangeRef.current(1, 1);
    return () => view.destroy();
  }, [fileName]);

  return <div className="code-editor" ref={host} />;
}

export default App;
