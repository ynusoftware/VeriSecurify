const proxyHandler = app => {
  const configuredHops = Number.parseInt(process.env.TRUST_PROXY_HOPS || "0", 10);
  const hops = Number.isInteger(configuredHops) && configuredHops >= 0 && configuredHops <= 10 ? configuredHops : 0;
  app.set("trust proxy", hops);
};
module.exports = proxyHandler;
