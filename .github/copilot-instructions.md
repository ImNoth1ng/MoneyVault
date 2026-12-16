# Project Guidelines

## Release Versioning

- Every commit that changes project files must also update `finanzas-ui/package.json` with the next semantic version and a meaningful `versionName` codename.
- Increment the patch version for fixes and maintenance, the minor version for backward-compatible features, and the major version for breaking changes.
- Keep the version indicator in the sidebar sourced from this package metadata; do not duplicate version strings in application code.
- Include the new version and codename in the commit message.
- Codenames (`versionName`) are a Pokémon name plus an adjective (Spanish or English) that represents that Pokémon, e.g. "Black Rayquaza", "Darkrai Shiny", "Pikachu Eléctrico". Do not reuse a codename.
