# Releasing ConnectKit

ConnectKit (`packages/connectkit`) is published to npm from GitHub Actions by the [Release ConnectKit](.github/workflows/release.yml) workflow. Nobody publishes from a laptop, and no npm token is stored in the repo.

## Steps

1. **Open a release PR** that:
   - sets `version` in `packages/connectkit/package.json`, for example `1.10.0-rc.0` for a release candidate or `1.10.0` for a stable release;
   - adds a `# 1.10.0` section at the top of `CHANGELOG.md` (use the version without `-rc.N`; a release candidate shares its stable version's section).
2. **Merge it** to `main`. For a maintenance release of an older major line, merge to its `release/<major>.x` branch instead (for example `release/1.x`).
3. **Run the workflow**: Actions → **Release ConnectKit** → **Run workflow**, pick the branch, and pick the dist-tag:
   - `next` for a release candidate (`1.10.0-rc.0`) from `main`. It keeps the candidate off `latest`, so a plain `npm install connectkit` doesn't get it. (Ranges such as `^1.9.0` skip pre-releases anyway.)
   - `latest` for a stable release from `main`.
   - `maintenance` for a stable release from a `release/<major>.x` branch. It's published as `v<major>-latest` (for example `v1-latest`) and doesn't move `latest` or GitHub's latest release.
4. **Approve the publish** when the `npm` environment asks. It must be someone other than the person who started the run.

The workflow then:

- refuses to run if the version, branch and dist-tag don't match (pre-releases go to `next` from `main`, stable releases to `latest` from `main` or to `maintenance` from `release/*`), if the version is already on npm or tagged, or if `CHANGELOG.md` has no section for it;
- installs from the lockfile with no dependency cache;
- installs, builds and lints exactly like the Quality Check;
- packs `packages/connectkit` and publishes it with npm provenance;
- creates the `v<version>` tag and a GitHub release with the CHANGELOG section as notes, marked as a pre-release for release candidates.

## Versions

- **Patch** (`1.9.3`): fixes only.
- **Minor** (`1.10.0`): new options, or dependency updates that don't need code changes in apps, such as a new `@aave/account` minor.
- **Major** (`2.0.0`): anything an app must change for, such as a new wagmi major or a removed option. Document the changes in `MIGRATION.md`.

Start with a release candidate (`-rc.0` on `next`) when a change affects what users see, and let an app such as Aave Pro try it before the stable release.

## One-time setup

1. **npm trusted publisher.** An npm maintainer of the `connectkit` package opens the package settings on npmjs.com → *Trusted Publisher* → GitHub Actions, and enters organization `family`, repository `connectkit`, workflow `release.yml`, environment `npm`.
2. **`npm` environment.** In the repo settings → Environments, create `npm`:
   - add required reviewers and turn on **Prevent self-review**, so the person who starts a run can't approve it;
   - under deployment branches, allow only `main` and `release/*`.
3. **Protect the release branches.** Add a ruleset for `main` and `release/*` that requires a reviewed pull request and restricts who can create `release/*` branches. Otherwise anyone with write access could create a `release/…` branch, change the workflow on it and run it.

Until step 1 is done, the publish job fails with an authentication error, and nothing is published or tagged.

## `connectkit-next-siwe`

This workflow publishes `connectkit` only. `packages/connectkit-next-siwe` is published separately and isn't covered yet.
