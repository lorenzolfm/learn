# The finished site: the book, with its drawings in a folder named after their
# contents, and the nginx rules for that folder in $conf.
{
  lib,
  stdenvNoCC,
  bookTools,
}:
stdenvNoCC.mkDerivation {
  name = "learn-site";
  src = lib.fileset.toSource {
    root = ../.;
    fileset = lib.fileset.unions [
      ../book.toml
      ../mermaid-init.js
      ../mermaid.min.js
      ../src
      ../stamp-scenes.sh
      ../theme
    ];
  };
  outputs = [
    "out"
    "conf"
  ];
  nativeBuildInputs = bookTools;
  buildPhase = ''
    mdbook build
    bash stamp-scenes.sh
  '';
  installPhase = ''
    cp -r book "$out"
    cp scenes.conf "$conf"
  '';
}
