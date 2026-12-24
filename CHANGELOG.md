# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-09

### Added

- First version of the Universal Powerline Bus (UPB) integration: network PIM client (local), dimmers, switches and links (scenes) listed in the configuration, state polling and reports.
- Scene triggers `link_activated` and `link_deactivated`, scene actions `activate_link`, `deactivate_link` and `set_level`, and the `upb_status` dashboard widget.
- Real descriptions and texts in English, French, German and Spanish, documentation in the four languages, and a drawn cover image.

### Removed

- The demonstration devices, weather driver, widget and scene entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-universal-powerline-bus-upb/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-universal-powerline-bus-upb/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-universal-powerline-bus-upb/releases/tag/v1.1.0
