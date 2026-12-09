import { fileURLToPath } from "node:url";
import express, { type ErrorRequestHandler } from "express";
import { handleRender } from "./render";
import { revectoApiKey } from "./revecto";

revectoApiKey();

const app = express();
app.use(express.json({ limit: "64kb" }));

app.post("/api/render", async (req, res) => {
  const result = await handleRender(req.body, process.env);
  if ("pdf" in result) {
    if (result.renderMs !== null) res.set("X-Render-Time-Ms", String(result.renderMs));
    res.type("application/pdf").send(Buffer.from(result.pdf));
    return;
  }
  res.status(result.status).json(result.body);
});

app.use(express.static(fileURLToPath(new URL("../dist", import.meta.url))));

const onError: ErrorRequestHandler = (error, _req, res, _next) => {
  const status = typeof error?.status === "number" ? error.status : 500;
  res.status(status).json({ error: status === 500 ? "Internal error" : String(error.message) });
};
app.use(onError);

const port = Number(process.env.PORT || 8787);
app.listen(port, () => {
  console.log(`Template gallery API on http://localhost:${port}`);
});
