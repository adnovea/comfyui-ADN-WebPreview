/* ==============================================================================
  Module Name   : any_websocket.js
  Author        : ADN
  Version       : 1.0.0
  Date          : December 2026
  Environment   : ComfyUI (Custom Nodes Frontend Extension)
  Dependencies  : /adn/any_start_port backend API endpoint

  Description :
    Adds a 'Launch Web Viewer' action button to ADN_Any_Web_Preview_Node in
    ComfyUI to start the TCP server on port 8101 and open the external viewer tab.
   ============================================================================== */

import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

const DEFAULT_NODE_WIDTH = 340;

app.registerExtension({
    name: "ADN.AnyWebPreview",
    async beforeRegisterNodeDef(nodeType, nodeData, app) {
        if (nodeData.name === "ADN_Any_Web_Preview_Node") {
            const onNodeCreated = nodeType.prototype.onNodeCreated;

            nodeType.prototype.onNodeCreated = function () {
                const res = onNodeCreated ? onNodeCreated.apply(this, arguments) : undefined;

                this.addWidget("button", "Launch Web Viewer", null, async () => {
                    const portWidget = this.widgets?.find((w) => w.name === "port");
                    const lanWidget = this.widgets?.find((w) => w.name === "allow_lan");

                    const port = portWidget ? portWidget.value : 8101;
                    const allow_lan = lanWidget ? lanWidget.value : true;

                    try {
                        const response = await api.fetchApi("/adn/any_start_port", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ port: port, allow_lan: allow_lan })
                        });

                        const result = await response.json();
                        if (result.status === "ok") {
                            const hostname = window.location.hostname || "127.0.0.1";
                            const targetUrl = `http://${hostname}:${port}`;
                            window.open(targetUrl, "_blank");
                        } else {
                            alert(`Failed to start server on port ${port}:\n${result.message}`);
                        }
                    } catch (err) {
                        alert(`Communication error with ComfyUI backend:\n${err}`);
                    }
                });

                if (typeof this.computeSize === "function" && typeof this.setSize === "function") {
                    const minSize = this.computeSize();
                    this.setSize([Math.max(DEFAULT_NODE_WIDTH, minSize[0]), minSize[1]]);
                }

                return res;
            };
        }
    }
});
