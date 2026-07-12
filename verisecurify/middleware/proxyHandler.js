const proxyHandler = (app) => {
  app.set("trust proxy", true);
};

module.exports = proxyHandler;
