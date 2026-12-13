# Reviewed local authoring

Use `apexrest project author --project . --request '{"version":1,"kind":"snapshot"}' --json` or MCP `apexrest_project` with `action:"author"` and the same JSON object as `request`. Keep the resolved profile and sourceRevision. For metadata-driven entity drafts see [scaffold](scaffold.md).

## Change a set of existing pages

In a pinned 26.2 project, adapt the page, region and operations to the inspected sources. Use the actual profile and source revision from snapshot. A changeSet request freezes a reviewable diff without changing the application.

```json
{
  "version": 1,
  "kind": "changeSet",
  "profile": "profile:apex262-ut262-mmd3479",
  "sourceRevision": "<snapshot SHA-256>",
  "operations": [
    {"id":"states","op":"staticLov","identity":"review-states","name":"REVIEW_STATES","values":["New","Ready"]},
    {"id":"state","op":"item","page":30,"item":{"name":"P30_STATE","type":"selectList","label":"State","region":"customer-report"}},
    {"id":"bind","op":"bind","page":30,"lov":{"kind":"lov","handle":"states"},"item":{"kind":"item","handle":"state"},"nullValue":{"display":"All"}},
    {"id":"refresh","op":"refresh","page":30,"after":["bind"],"items":[{"kind":"item","handle":"state"}],"regions":["customer-report"]}
  ]
}
```

A refresh does not add SQL filtering. Review the submitted items and predicate separately. Up to 50 operations can use typed handles, explicit `after` dependencies, existing named references, region and item fragments or an existing semantic operation under `op:"edit",operation:{...}`. A static LOV preserves the ordered literal values as both display and return. Existing LOVs can be bound by ID or unique name with `expectedLovDigest`. Bind page operations to `expectedDigest` for the file if previously reviewed. Agent text is never interpolated into SQL or PL/SQL.

## Review and recover

Inspect the full diff, read set and file preimages. For a reviewed plan send `{"kind":"commit","version":1,"planDigest":"<reviewed digest>"}`. Keep the returned journal ID and revision. Project source writers share the Composer ownership lock. The journal includes private source bytes. Never attach it to a public issue. Atomic replacement is per file. Interrupted work blocks preview, context, deployment and further changes.

For an interrupted authoring write, send `{"version":1,"kind":"recover","journalId":"<uuid>","planDigest":"<digest>","action":"resume"}` or choose `restore` to restore recognized preimages. Review the remaining paths, then repeat with `expectedRecoveryDigest` from that review. Unknown bytes or lost ownership block writes. Composer blueprints retain their own recovery commands and receipts. Check the compiler and local preview separately. No authoring request imports an application.
