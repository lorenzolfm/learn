{
  dockerTools,
  revision,
  server,
}:
dockerTools.buildLayeredImage {
  name = "learn";
  tag = "local";
  architecture = "arm64";
  # apps/learn/app.yaml in homelab runs it as 101 too.
  extraCommands = "mkdir -m 1777 tmp";
  config = {
    Cmd = server.start;
    User = "101:101";
    ExposedPorts."8080/tcp" = { };
    Labels = {
      "org.opencontainers.image.source" = "https://github.com/lorenzolfm/learn";
      "org.opencontainers.image.revision" = revision;
    };
  };
}
