# Notes for Claude

## Saving Claude tokens with the local models

`.mcp.json` connects `local-llm-remote`, the LLM gateway on the home server (Qwen4 on its GPU).
Its tools do reading and drafting on the server, so only short answers come back into the
conversation. Use them when they fit:

- `review_changes`: a first-pass review of a pushed branch's diff, one line per finding.
- `summarize_changes`: draft a PR description, commit message, changelog or summary from a branch.
- `find_in_repo`: answer "where is X handled?" with `path:line` places.
- `repo_map`: one line per file, for orienting in an unfamiliar part of the repo.
- `ask_with_repo_files`: questions about big files, instead of reading them whole.
- `ask`: boilerplate and first drafts.

The local model is smaller than Claude. Check what it says against the code before acting on it,
and do the final review and anything subtle yourself. Don't send it secrets, keys or personal data.
The repo tools work on pushed branches of repos approved on the server. If one says the repo isn't
approved, tell the user (`sudo llm-gateway-add-repo` on the server). If the tools aren't available,
`LOCAL_LLM_TOKEN` isn't set in this environment; carry on without them.
