# APEXREST

Build Oracle APEX pages with **Codex** or **Claude Code**. Your agent uses the plugin’s component library to write APEXlang. Preview and edit the page locally without a database connection or repeated imports.

[Watch demo (1:08)](https://apex.rest/#overview) · [Features](https://apexrest-dev.github.io/apexrest/features/) · [Docs](https://apexrest-dev.github.io/apexrest/docs/)

![The agent writes APEXlang. You preview and edit locally, then choose when to import into Oracle APEX.](docs/assets/overview.svg)

## Install

Use **Node.js 24–26** (24 LTS recommended). Run the commands for your agent in a terminal.

**Codex**

```sh
codex plugin marketplace add apexrest-dev/apexrest
codex plugin add apexrest-apex@apexrest
```

**Claude Code**

```sh
claude plugin marketplace add apexrest-dev/apexrest
claude plugin install apexrest@apexrest
```

## Quick start

Open an existing APEXlang project and start a new session with your agent.

> Use APEXREST to set up a local preview of this app with sample data. Give me the URL and flag any unsupported components. Do not connect to Oracle or import anything.

The [local preview](https://apexrest-dev.github.io/apexrest/local-preview/) simulates APEX and requires a one-time download of the browser runtime. Choose **Review** → **Select on page**, then click a component to edit a label or leave a comment for your agent.

Starting from scratch? Follow the [project setup guide](https://apexrest-dev.github.io/apexrest/getting-started/#create-or-adopt-a-project).

New projects use the latest reviewed APEXlang profile by default. **APEX 26.2.1** uses the **26.2** profile, SQLcl `26.3.0.260.1620` and Oracle MMD `26.2.0+3479`. Existing projects keep their compiler lock. See [toolchain selection](docs/apex-26.2.md#select-the-262-toolchain).

## Deploy to Oracle

APEXREST deploys only to **DEV, QA and TEST**. Asking the agent to change a specific app in one of these environments [authorizes the import](https://apexrest-dev.github.io/apexrest/deployment/). The plugin uses Java 21 and SQLcl to validate the source, checks for conflicts and backs up the app before import.

On APEX 26.2, [TypeSafe Jev](docs/jev.md) can choose native components, tune display settings on each edit and compare the result with a cropped screenshot. Group up to ten targets in one scaffold request. Jev and image sharing each require project opt-in.

Watch the [APEXREST 3.2 demo](https://github.com/apexrest-dev/apexrest/tree/main/media/jev-3.2) or inspect the [ten-edit benchmark](https://github.com/apexrest-dev/apexrest/tree/main/media/jev-3.2/benchmark). With Jev and one final save, the plugin took 5.09 seconds for ten visual edits. Version 3.1 took 10.20 seconds with a search per component and 5.78 seconds with a shared search per edit.

For several existing pages in one 26.2 app, describe the changes together. APEXREST prepares independent pages in parallel and imports eligible groups through separate SQLcl sessions under one deployment. Each group can commit independently. Ask for one batch if the changes must stay together. See [parallel page changes](docs/apex-26.2.md#change-several-pages-together), [verification of repeated caption edits](docs/apex-26.2.md#paired-page-comparison) and [3.1.0 timings on one TEST application](docs/implementation-status.md#paired-page-changes-with-310).

---

[Verification status](https://apexrest-dev.github.io/apexrest/implementation-status/) · [Contributing](CONTRIBUTING.md) · [Issues](https://github.com/apexrest-dev/apexrest/issues) · [Security](SECURITY.md) · [Apache 2.0](LICENSE)
