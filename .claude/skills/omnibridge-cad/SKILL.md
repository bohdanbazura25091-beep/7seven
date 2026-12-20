---
name: omnibridge-cad
description: |
  Work inside CAD, BIM and 3D apps (AutoCAD, Revit, Archicad, SketchUp, Blender,
  Rhino, 3ds Max, SOLIDWORKS, Unreal Engine, FreeCAD, QGIS and more) through the
  OmniBridge MCP server. Use when the user wants to install or connect OmniBridge,
  draw or edit a model in one of these apps, move a model between apps
  (Revit -> Blender -> Unreal), check a drawing, or take a viewport screenshot.
  Triggers: "OmniBridge", "підключи Claude до AutoCAD/Revit/Blender",
  "намалюй в AutoCAD", "перенеси модель", "CAD MCP".
license: MIT
metadata:
  source: https://github.com/ayoubmep/omnibridge-mcp
---

# OmniBridge MCP: Claude inside CAD / BIM / 3D apps

OmniBridge is one MCP server that gives the model five tools for every supported app.
Instead of hundreds of fixed tools, the model writes a short script that runs inside
the app, following that app's scripting guide.

| Tool | Use |
|---|---|
| `cad_apps` | Which apps are supported and which are reachable right now. Call first. |
| `cad_skill` | Scripting guide for one app: language, predefined names, units, recipes, traps. Call before the first script in an app. |
| `cad_read` | Run a script that only inspects the model. |
| `cad_modify` | Run a script that changes the model (one undo step where the app allows). |
| `cad_screenshot` | Picture of the viewport, to check the result. |

## Where it can run

- **Windows only**, Python 3.10+, with the design apps installed and open on that PC.
- It does **not** work from a Claude Code cloud session (Linux container, no CAD apps).
  Use it from Claude Desktop or local Claude Code on the user's Windows PC.
- If the tools `cad_*` are not in the tool list, OmniBridge is not connected: walk the
  user through the install below instead of pretending to draw.

## Install (on the user's Windows PC)

1. Install uv (recommended) or use pip, then:
   ```bash
   uv tool install git+https://github.com/ayoubmep/omnibridge-mcp
   ```
2. Check what it sees: `omnibridge apps`
3. Connect the AI client (prints the exact config snippet):
   ```bash
   omnibridge config claude-desktop   # or: claude-code, cursor, vscode, all
   ```
   For Claude Code: `claude mcp add` with the command the snippet shows.
4. Apps that need an in-app bridge:
   ```bash
   omnibridge install blender   # rhino, 3dsmax, sketchup, freecad, fusion,
                                # maya, c4d, houdini, qgis, revit, or all
   ```
   Then restart the app. AutoCAD, SOLIDWORKS, Archicad (with Tapir), Tekla, Navisworks
   need nothing extra: just open the app and a file. Rhino needs the startup line the
   command prints pasted by hand.
5. Remove: `omnibridge uninstall <app>`.

Tested end to end: AutoCAD 2024, Revit 2026 (via pyRevit Routes), Archicad 29,
Blender 5.2, SOLIDWORKS 2025, Unreal Engine 5.8. Everything else is untested.
Not possible: Twinmotion, Lumion, D5, Enscape, AutoCAD LT, Shapr3D.

## Workflow

1. `cad_apps` -> confirm the target app is reachable. If not, say which app to open.
2. `cad_skill(app)` -> read the guide; respect its units and predefined names.
3. `cad_read` to learn the current model (layers, levels, units, selection) before
   changing anything.
4. `cad_modify` with a small, focused script. One logical change per call, with a clear
   description (it becomes the undo step name).
5. `cad_screenshot` and look at it. Fix and repeat until it matches the request.
6. Report what changed, in the user's language.

Cross-app (e.g. tower in Revit, plan in AutoCAD, render in Unreal): export from the
source app with its own API (IFC/FBX/OBJ/DWG) to a file path, then import in the target
app, or rebuild the geometry from data read with `cad_read`.

## Safety

- Scripts are **not sandboxed**: they can delete geometry and write files. Keep the
  client's approval prompt on for `cad_modify`; ask the user to save or work on a copy.
- Bridges listen on `127.0.0.1` with a token in `~/.omnibridge/token`.
- Never expose `omnibridge serve --transport http` publicly without an authenticated
  tunnel.

## Example prompts

- "Use OmniBridge. Which CAD apps are open? In AutoCAD draw a 6 x 4 m room on layer
  A-WALL with a 900 mm door on the south wall, then show a screenshot."
- "In Revit make a 75-storey tower, each floor rotated 1.2°, then rebuild it in
  Blender and render it in Unreal."
- `omnibridge run autocad "result = {'file': doc.Name, 'entities': ms.Count}"` for
  quick terminal debugging.
