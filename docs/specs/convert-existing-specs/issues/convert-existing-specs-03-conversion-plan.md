---
note-type: ticket
project: honeyspec
tags: [ticket, honeyspec]
created: 2026-12-28
feature: convert-existing-specs
status: ready-for-agent
blocked-by: []
---
# 03: Show the conversion plan

Back to [[convert-existing-specs - spec]]

**What to build:** Running the conversion script in plan mode on one project of a vault lists its existing files: specs, tickets, maps, ADRs and the glossary, each with its current path, new path and `created` date. Files it does not recognise are listed as not converted. Nothing is written. The older layout is described as data in the Matt profile, and the script names no SDD. The test vault helper gains a way to make a repo a real git repo with a commit, unless the done-review feature has already added it.

- [ ] The plan is printed for a person, and as JSON on request
- [ ] New paths follow Note-Conventions, with the feature taken from the folder's name and the project slug from the project note
- [ ] `created` is the oldest of the first commit date and the file's dates on disk, tested with each of them as the older one
- [ ] Files already in the format are not listed for conversion
- [ ] Unrecognised files under the older layout's folders are listed as not converted
- [ ] A project that is not set up, or is out of the vault format, is refused with a pointer to the setup or `update-vault`
- [ ] A vault outside the current folder is refused, as in the other scripts
- [ ] Plan mode leaves the disk unchanged, in a single-repo vault and in a vault of several repos
