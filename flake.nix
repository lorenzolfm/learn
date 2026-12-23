{
  description = "learn.lorenzo.sh — a self-taught learning log, built with mdBook";

  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";
  };

  outputs =
    { self, nixpkgs }:
    let
      system = "x86_64-linux";
      pkgs = nixpkgs.legacyPackages.${system};
      revision = self.rev or self.dirtyRev or "unknown";

      # What the dev shell and the deployed site are both built with.
      bookTools = [
        pkgs.mdbook
        pkgs.mdbook-mermaid
      ];

      site = pkgs.callPackage ./nix/site.nix { inherit bookTools; };
      server = pkgs.callPackage ./nix/server.nix { inherit site; };
      # The cluster node is a Raspberry Pi. Its nginx comes prebuilt from
      # cache.nixos.org and the rest is files, so nothing here is emulated.
      image = pkgs.callPackage ./nix/image.nix {
        inherit revision;
        server = nixpkgs.legacyPackages.aarch64-linux.callPackage ./nix/server.nix {
          inherit site;
          inherit (pkgs) writeText;
        };
      };
      deploy = pkgs.callPackage ./nix/deploy.nix {
        inherit image;
        checks = self.checks.${system};
      };
    in
    {
      packages.${system} = {
        inherit deploy image site;
        default = site;
      };

      # garimpo builds each of these on every pull request.
      checks.${system} = {
        inherit image site;
        fmt = pkgs.runCommand "fmt" { nativeBuildInputs = [ pkgs.nixfmt ]; } ''
          nixfmt --check ${./flake.nix} ${./nix}/*.nix
          touch "$out"
        '';
        links = pkgs.runCommand "links" { nativeBuildInputs = [ pkgs.python3 ]; } ''
          python3 ${./nix/check-links.py} ${site}
          touch "$out"
        '';
        scenes = pkgs.runCommand "scenes" { nativeBuildInputs = [ pkgs.nodejs ]; } ''
          bash ${./nix/check-scenes.sh} ${./src}
          touch "$out"
        '';
        serve =
          pkgs.runCommand "serve"
            {
              nativeBuildInputs = [ pkgs.curl ];
            }
            ''
              bash ${./nix/check-serve.sh} ${site} ${server.program} ${server.config}
              touch "$out"
            '';
      };

      formatter.${system} = pkgs.nixfmt-tree;

      devShells.${system}.default = pkgs.mkShell { packages = bookTools; };
    };
}
