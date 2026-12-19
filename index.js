const SETTING_RCLIP_TOKEN = "rclipProgramToken";
const SETTING_RUNNER_TOKEN = "runnerProgramToken";

function makeError(message) {
  return new Error(message);
}

async function getSelectedPrograms(api) {
  const rclipToken = api.settings.get(SETTING_RCLIP_TOKEN, "");
  const runnerToken = api.settings.get(SETTING_RUNNER_TOKEN, "");
  if (!rclipToken) throw makeError("Select the RClip executable first.");
  if (!runnerToken) throw makeError("Select the OSP RClip Runner executable first.");

  const kept = await api.programs.list();
  const rclip = kept.find((program) => program.token === rclipToken);
  const runner = kept.find((program) => program.token === runnerToken);
  if (!rclip) throw makeError("The RClip permission is missing or was revoked. Select RClip again.");
  if (!runner) throw makeError("The Runner permission is missing or was revoked. Select the Runner again.");
  return { rclip, runner };
}

function getActiveProject(api) {
  const project = api.stores.useProjectStore.getState();
  if (project.opening) throw makeError("Safelight is still opening the project.");
  if (!project.root) throw makeError("No local Safelight project is open.");

  const projectPath = api.project.pathOf(project.root);
  if (!projectPath) throw makeError("Safelight did not provide a local project path. The desktop app is required.");

  const catalog = api.stores.useCatalogStore.getState();
  if (catalog.loading) throw makeError("The Safelight photo catalogue is still loading.");
  return { project, projectPath, photoCount: catalog.photos.length };
}

async function runRclip(api, query, top = 10, signal) {
  const cleanQuery = String(query ?? "").trim();
  if (!cleanQuery) throw makeError("Enter a search phrase.");
  if (!Number.isInteger(top) || top < 1 || top > 99) {
    throw makeError("The result count must be a whole number between 1 and 99.");
  }

  const { project, projectPath, photoCount } = getActiveProject(api);
  const { rclip, runner } = await getSelectedPrograms(api);

  const result = await api.programs.run(
    runner.token,
    [
      "--rclip", rclip.path,
      "--project-root", projectPath,
      "--query", cleanQuery,
      "--top", String(top)
    ],
    {
      timeoutMs: 180000,
      signal
    }
  );

  if (result.killed === "cancelled") throw makeError("Search cancelled.");
  if (result.killed === "timeout") throw makeError("RClip search timed out after three minutes.");
  if (result.exitCode !== 0) {
    const detail = result.stderr.trim();
    throw makeError(`RClip Runner exited with code ${result.exitCode ?? "unknown"}.${detail ? `\n${detail}` : ""}`);
  }

  let matches;
  try {
    matches = JSON.parse(result.stdout);
  } catch (error) {
    throw makeError(`RClip did not return valid JSON. ${error instanceof Error ? error.message : String(error)}${result.stderr ? `\n${result.stderr}` : ""}`);
  }

  if (!Array.isArray(matches) || !matches.every((item) =>
    item && typeof item.filepath === "string" && typeof item.score === "number"
  )) {
    throw makeError("RClip returned JSON in an unexpected format.");
  }

  console.info("[OSP RClip Bridge] Search completed", {
    project: project.name,
    query: cleanQuery,
    requestedResults: top,
    resultCount: matches.length
  });

  return {
    projectName: project.name,
    projectPath,
    cataloguePhotoCount: photoCount,
    query: cleanQuery,
    requestedResults: top,
    matches
  };
}

function BridgeSettings({ api }) {
  const h = api.react.createElement;
  const [busy, setBusy] = api.react.useState(false);
  const [status, setStatus] = api.react.useState("Choose the RClip executable and the OSP RClip Runner once. The selections are remembered.");
  const [rclipPath, setRclipPath] = api.react.useState(api.settings.get("rclipProgramPath", ""));
  const [runnerPath, setRunnerPath] = api.react.useState(api.settings.get("runnerProgramPath", ""));
  const [rclipGranted, setRclipGranted] = api.react.useState(false);
  const [runnerGranted, setRunnerGranted] = api.react.useState(false);

  const refreshPermissions = async () => {
    try {
      const kept = await api.programs.list();
      const rclipToken = api.settings.get(SETTING_RCLIP_TOKEN, "");
      const runnerToken = api.settings.get(SETTING_RUNNER_TOKEN, "");
      const rclip = kept.find((program) => program.token === rclipToken);
      const runner = kept.find((program) => program.token === runnerToken);
      setRclipGranted(Boolean(rclip));
      setRunnerGranted(Boolean(runner));
      if (rclip) setRclipPath(rclip.path);
      if (runner) setRunnerPath(runner.path);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    }
  };

  api.react.useEffect(() => {
    let mounted = true;
    api.programs.list().then((kept) => {
      if (!mounted) return;
      const rclipToken = api.settings.get(SETTING_RCLIP_TOKEN, "");
      const runnerToken = api.settings.get(SETTING_RUNNER_TOKEN, "");
      const rclip = kept.find((program) => program.token === rclipToken);
      const runner = kept.find((program) => program.token === runnerToken);
      setRclipGranted(Boolean(rclip));
      setRunnerGranted(Boolean(runner));
      if (rclip) setRclipPath(rclip.path);
      if (runner) setRunnerPath(runner.path);
      if (rclip && runner) setStatus("Both programs are selected and their permissions are available.");
      else setStatus("Select any missing program below. Safelight will ask you to approve each executable.");
    }).catch((error) => {
      if (mounted) setStatus(error instanceof Error ? error.message : String(error));
    });
    return () => { mounted = false; };
  }, []);

  const chooseProgram = async (role) => {
    setBusy(true);
    setStatus(`Select ${role === "rclip" ? "RClip" : "OSP RClip Runner"} in the file chooser. Safelight will ask for permission.`);
    try {
      const tokenKey = role === "rclip" ? SETTING_RCLIP_TOKEN : SETTING_RUNNER_TOKEN;
      const pathKey = role === "rclip" ? "rclipProgramPath" : "runnerProgramPath";
      const previousToken = api.settings.get(tokenKey, "");
      const selected = await api.programs.pick({
        title: role === "rclip" ? "Select the RClip executable" : "Select the OSP RClip Runner executable",
        replacing: previousToken || undefined
      });
      if (!selected) {
        setStatus("Selection cancelled. Existing settings were left unchanged.");
        return;
      }
      api.settings.set(tokenKey, selected.token);
      api.settings.set(pathKey, selected.path);
      if (role === "rclip") {
        setRclipPath(selected.path);
        setRclipGranted(true);
      } else {
        setRunnerPath(selected.path);
        setRunnerGranted(true);
      }
      setStatus(`${role === "rclip" ? "RClip" : "Runner"} selected and permission saved.`);
      await refreshPermissions();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const buttonStyle = {
    padding: "7px 11px",
    borderRadius: "6px",
    border: "1px solid var(--sl-border, #777)",
    cursor: busy ? "wait" : "pointer",
    color: "inherit",
    background: "var(--sl-panel, transparent)"
  };
  const pathStyle = {
    fontSize: "0.86em",
    opacity: 0.82,
    overflowWrap: "anywhere",
    marginTop: "4px"
  };

  return h("div", { style: { display: "flex", flexDirection: "column", gap: "12px", width: "100%", maxWidth: "48rem" } },
    h("p", { style: { margin: 0, lineHeight: 1.5 } },
      "OSP RClip Bridge connects Safelight to your local RClip installation. Select both executables below. Safelight stores the approvals for this extension; you only need to repeat this when replacing an executable or revoking its permission."
    ),
    h("div", { style: { display: "flex", flexDirection: "column", gap: "5px" } },
      h("div", { style: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: "10px" } },
        h("button", { type: "button", disabled: busy, style: buttonStyle, onClick: () => chooseProgram("rclip") }, rclipGranted ? "Change RClip executable" : "Select RClip executable"),
        h("span", { style: { fontSize: "0.85em", opacity: 0.85 } }, rclipGranted ? "Permission available" : "Permission not configured")
      ),
      h("div", { style: pathStyle }, rclipPath || "No RClip executable selected")
    ),
    h("div", { style: { display: "flex", flexDirection: "column", gap: "5px" } },
      h("div", { style: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: "10px" } },
        h("button", { type: "button", disabled: busy, style: buttonStyle, onClick: () => chooseProgram("runner") }, runnerGranted ? "Change Runner executable" : "Select Runner executable"),
        h("span", { style: { fontSize: "0.85em", opacity: 0.85 } }, runnerGranted ? "Permission available" : "Permission not configured")
      ),
      h("div", { style: pathStyle }, runnerPath || "No OSP RClip Runner selected")
    ),
    h("div", { role: "status", "aria-live": "polite", style: { fontSize: "0.9em", whiteSpace: "pre-wrap", opacity: 0.9 } }, status),
    h("p", { style: { margin: 0, fontSize: "0.82em", opacity: 0.72, lineHeight: 1.5 } },
      "The selected native programs run locally with your account's permissions. Only approve the RClip executable you installed and the OSP RClip Runner you built from this project."
    )
  );
}

export function activate(api) {
  api.registerSettings({
    title: "RClip Bridge",
    order: 80,
    fields: [],
    keywords: ["RClip", "Runner", "native executable", "permissions"],
    component: () => api.react.createElement(BridgeSettings, { api })
  });

  api.commands.register({
    name: "rclip-bridge-search",
    summary: "Run a local RClip semantic search in the active Safelight project.",
    usage: ["rclip-bridge-search <search phrase> [--top N]"],
    examples: ["rclip-bridge-search deer in forest", "rclip-bridge-search concrete bunker --top 25"],
    run: async (ctx) => {
      const words = [...ctx.words];
      let top = 10;
      if (words.length >= 2 && words[words.length - 2] === "--top") {
        const rawTop = words.pop();
        words.pop();
        if (!/^[0-9]{1,2}$/.test(rawTop) || Number(rawTop) < 1 || Number(rawTop) > 99) {
          throw makeError("Use --top followed by a whole number between 1 and 99.");
        }
        top = Number(rawTop);
      }
      const query = words.join(" ").trim();
      if (!query) throw makeError("Provide a search phrase.");
      ctx.info(`Running RClip in the active Safelight project (top ${top})…`);
      const data = await runRclip(api, query, top, ctx.signal);
      ctx.result(data);
      ctx.print(`RClip returned ${data.matches.length} of up to ${top} requested results for: ${query}`);
    }
  });

  console.info("[OSP RClip Bridge] Loaded. Configure executables in Preferences → Extensions → OSP RClip Bridge.");
}
