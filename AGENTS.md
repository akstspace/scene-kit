# Scene Kit is a public repository

Every file and commit pushed here is visible to anyone. Only publish reusable engine code, documentation, tests, fictional examples and assets cleared for redistribution.

- Keep user work in a separate private folder outside this checkout. Never commit personal films, stories, cast files, recordings, prompts, addresses, routes, coordinates from projects, map caches, reference images, renders, screenshots, experiments, logs, local settings or credentials. This applies to examples, tests, issue descriptions, commit messages and generated bundles too.
- Use synthetic fixtures. Do not copy a project into the kit to demonstrate a feature. Extract the general behavior and remove all identifying inputs. Verify sources and redistribution terms before adding any asset. Keep notices and map attribution intact.
- Stage explicit paths only. Review `git status --short`, `git diff --cached --stat`, the staged text, binary contents, metadata and link targets before publishing. Check the author uses a public identity. Never force-add ignored files. If uncertain, leave the file out and ask.
- Run only trusted scripts. Never upload user data to map, speech, image, cloud or other external services without approval for that transfer. Ask separately before spending money. Speech is off by default.

Run `npm test` for CLI and tool changes. For renderer changes, install the `world/` dependencies and run `npm run build` to type-check, test and refresh the checked-in stage and bundles. Keep optional rendering work deterministic and isolate it from the cast and traffic random stream. Verify a short private take before committing visual changes.
