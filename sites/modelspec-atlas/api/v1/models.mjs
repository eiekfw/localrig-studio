// Optional GET /api/v1/models descriptor for ModelSpec Atlas's publisher-funded router.
export default function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify({
    object: "list",
    data: [
      {
        id: "alibaba/qwen3.8-flash",
        object: "model",
        owned_by: "modelspec-atlas-publisher-funded",
      },
    ],
  }));
};
