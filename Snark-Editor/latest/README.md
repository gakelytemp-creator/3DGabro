# SNARK Editor — stable launch URL

This folder is the **stable browser entry point** for the current SNARK Editor.

GitHub Pages path (when Pages is enabled for this repository):

https://gakelytemp-creator.github.io/3DGabro/Snark-Editor/latest/

Current target: `../Snark_editor_36.html`.

## Release rule

- Preserve each numbered `Snark_editor_NN.html` file unchanged as history.
- Update only `latest/index.html`'s target after the newest numbered file has been checked.
- A user launches the **same URL** each time, with no download/save-as cycle.
- GitHub raw/blob links are source viewers; they are not the browser application URL.
- GitHub Pages must be enabled separately in repository Settings → Pages → Deploy from a branch → main / (root) if it isn't already.
