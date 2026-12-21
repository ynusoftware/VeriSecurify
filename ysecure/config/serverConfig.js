const port = Number(process.env.PORT || 3000);
const environment = process.env.NODE_ENV || "production";

module.exports = {
  port,
  environment
};
