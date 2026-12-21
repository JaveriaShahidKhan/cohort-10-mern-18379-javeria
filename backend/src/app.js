const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const pinoHttp = require("pino-http");
const env = require("./config/env");
const logger = require("./config/logger");
const routes = require("./routes");
const notFound = require("./middleware/notFound.middleware");
const errorHandler = require("./middleware/error.middleware");

const app = express();

app.disable("x-powered-by");

// Request/response logging first, so every later middleware and route is covered.
app.use(
  pinoHttp({
    logger,
    customLogLevel: (req, res, error) => {
      if (error || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
    serializers: {
      req: (req) => ({ method: req.method, url: req.url }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
  }),
);

app.use(helmet());
app.use(cors({ origin: env.clientUrl }));
// 2 MB keeps the import endpoint's limit aligned with the Profile UI limit.
app.use(express.json({ limit: "2mb" }));

app.use("/api", routes);

// 404 for unknown routes, then the single global error handler (always last).
app.use(notFound);
app.use(errorHandler);

module.exports = app;
