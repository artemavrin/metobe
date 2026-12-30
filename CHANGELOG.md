# Changelog

## [0.11.8](https://github.com/artemavrin/metobe/compare/v0.11.7...v0.11.8) (2026-12-30)


### Bug Fixes

* **chat:** give the compaction summary room and keep one cut off at the limit ([#158](https://github.com/artemavrin/metobe/issues/158)) ([4553163](https://github.com/artemavrin/metobe/commit/4553163207fa490b495a63eeaad03e5ba272b47d))

## [0.11.7](https://github.com/artemavrin/metobe/compare/v0.11.6...v0.11.7) (2026-12-30)


### Bug Fixes

* **chat:** bound tool history and compact over-budget conversations ([#156](https://github.com/artemavrin/metobe/issues/156)) ([57b93fa](https://github.com/artemavrin/metobe/commit/57b93faae120d6fa0d7fcb164ad0c48fa6afb8c3))

## [0.11.6](https://github.com/artemavrin/metobe/compare/v0.11.5...v0.11.6) (2026-12-21)


### Bug Fixes

* **chat:** earlier questions' big call inputs are not sent again ([#155](https://github.com/artemavrin/metobe/issues/155)) ([53410a2](https://github.com/artemavrin/metobe/commit/53410a235c3404b55c34867b96983698621a4400))
* **updater:** restore public schema on rollback ([9bb6ae5](https://github.com/artemavrin/metobe/commit/9bb6ae5b1f0b9deaadc0b0a54ef45ff5d0620648))

## [0.11.5](https://github.com/artemavrin/metobe/compare/v0.11.4...v0.11.5) (2026-11-24)


### Bug Fixes

* **chat:** record each model pass once, with what its finished steps cost ([425a024](https://github.com/artemavrin/metobe/commit/425a024b410378be51cbaa5a850e59a82fa726d0))
* **chat:** record each model pass once, with what its finished steps cost ([685ba3e](https://github.com/artemavrin/metobe/commit/685ba3ed506575f30ffb75859302aa3d58d93efd))

## [0.11.4](https://github.com/artemavrin/metobe/compare/v0.11.3...v0.11.4) (2026-11-24)


### Bug Fixes

* **whats-new:** the type check passes again, so a release is not held back ([b89eace](https://github.com/artemavrin/metobe/commit/b89eace885c26af96d4ae9c08c6c5766bf1fcb39))

## [0.11.3](https://github.com/artemavrin/metobe/compare/v0.11.2...v0.11.3) (2026-11-24)


### Bug Fixes

* a tool call that never got its result no longer breaks every later question of the chat ([bbcd173](https://github.com/artemavrin/metobe/commit/bbcd173ff318e69a786aaf547ff8028735a94afe))

## [0.11.2](https://github.com/artemavrin/metobe/compare/v0.11.1...v0.11.2) (2026-11-24)


### Bug Fixes

* **whats-new:** merge the versions a person missed into one window, say so when nothing notable ([00db2ed](https://github.com/artemavrin/metobe/commit/00db2ed4f69110e549346576f7b4d018af1d2b79))

## [0.11.1](https://github.com/artemavrin/metobe/compare/v0.11.0...v0.11.1) (2026-11-20)


### Features

* **sandbox:** manage the sandbox in Settings — limits, shutting a box down, internet ([#130](https://github.com/artemavrin/metobe/issues/130)) ([294e5ce](https://github.com/artemavrin/metobe/commit/294e5ceadaf165ca80f916fe524f6672999dff5e))

## [0.11.0](https://github.com/artemavrin/metobe/compare/v0.10.2...v0.11.0) (2026-11-20)


### Features

* **sandbox:** the model runs code and makes files, a file opens beside the chat ([#128](https://github.com/artemavrin/metobe/issues/128)) ([544715c](https://github.com/artemavrin/metobe/commit/544715cfdad80ed4b800350e46dea37583208409))

## [0.10.2](https://github.com/artemavrin/metobe/compare/v0.10.1...v0.10.2) (2026-11-18)


### Bug Fixes

* **pii-guard:** long chats get through on a slow server ([74564f6](https://github.com/artemavrin/metobe/commit/74564f6527849d7234183e51d139bca155c28e1e))
* **pii-guard:** long chats get through on a slow server, memory waits for the guard ([439b842](https://github.com/artemavrin/metobe/commit/439b842408172b9d4b6c87bfe1ba8dd1cf77911d))

## [0.10.1](https://github.com/artemavrin/metobe/compare/v0.10.0...v0.10.1) (2026-11-18)


### Bug Fixes

* **pii-guard:** the switch sets up data protection ([f65268d](https://github.com/artemavrin/metobe/commit/f65268d17e66fac2916663a44ad3f971225e4c89))
* **pii-guard:** the switch sets up data protection, no hand edits ([199ae77](https://github.com/artemavrin/metobe/commit/199ae77ca165be7477c6be9d14f1bdb132596547))

## [0.10.0](https://github.com/artemavrin/metobe/compare/v0.9.0...v0.10.0) (2026-11-17)


### Features

* **models:** the admin renames a model, and a sync keeps the name ([#120](https://github.com/artemavrin/metobe/issues/120)) ([89168b0](https://github.com/artemavrin/metobe/commit/89168b06a23d248ca4adb114344a3ba4c006e1a8))
* **pii-guard:** mask personal data before external models ([#117](https://github.com/artemavrin/metobe/issues/117)) ([2bda1e1](https://github.com/artemavrin/metobe/commit/2bda1e12d98e1d386785a649b7806278ebb31255))
* **sources:** decision models in an OpenAI-compatible source ([#122](https://github.com/artemavrin/metobe/issues/122)) ([7c00744](https://github.com/artemavrin/metobe/commit/7c007441b93f402a021c408f719434f8a38c0da1))


### Bug Fixes

* **settings:** one settings window, and dialogs inside it dim the page ([#119](https://github.com/artemavrin/metobe/issues/119)) ([bb8c8e6](https://github.com/artemavrin/metobe/commit/bb8c8e6f71362140ad642dbbf837758e36611e14))

## [0.9.0](https://github.com/artemavrin/metobe/compare/v0.8.3...v0.9.0) (2026-11-16)


### Features

* **memory:** Metobe memory — people, promises, schedule, «Не упустить», Telegram and mail ([#113](https://github.com/artemavrin/metobe/issues/113)) ([338e4ae](https://github.com/artemavrin/metobe/commit/338e4aed3b45088dd12624b7a940e71d3e5611b9))


### Bug Fixes

* **memory:** plain words in the mail offer ([#115](https://github.com/artemavrin/metobe/issues/115)) ([def798c](https://github.com/artemavrin/metobe/commit/def798cbd0b25e8137350785979b79787a06ad39))

## [0.8.3](https://github.com/artemavrin/metobe/compare/v0.8.2...v0.8.3) (2026-11-12)


### Bug Fixes

* **mcp:** a call that finds its client closed is made again on a fresh one ([#111](https://github.com/artemavrin/metobe/issues/111)) ([72810ee](https://github.com/artemavrin/metobe/commit/72810eec5799018d0d0645d2c1efedf734da1408))
* **worker:** keep the bundle's require shim from clashing with a dependency's createRequire ([#109](https://github.com/artemavrin/metobe/issues/109)) ([5780880](https://github.com/artemavrin/metobe/commit/578088049fb82289c55eacc6f60d069dd782a94b))

## [0.8.2](https://github.com/artemavrin/metobe/compare/v0.8.1...v0.8.2) (2026-11-06)


### Bug Fixes

* «Проверить сейчас» stays after an update, and releases are checked every hour ([#101](https://github.com/artemavrin/metobe/issues/101)) ([4bf7ca0](https://github.com/artemavrin/metobe/commit/4bf7ca0f5e7ac53c3a3fc98f0d2dda551392813c))
* new task results and runs reach an open page at once — a server stream instead of looking every few seconds ([#107](https://github.com/artemavrin/metobe/issues/107)) ([51a7faa](https://github.com/artemavrin/metobe/commit/51a7faabda7e6a06e397a4a015051392bb0bfe03))

## [0.8.1](https://github.com/artemavrin/metobe/compare/v0.8.0...v0.8.1) (2026-11-06)


### Bug Fixes

* «What's new» keeps its closing page when a version has no «И ещё» — the last change shows its own description ([#105](https://github.com/artemavrin/metobe/issues/105)) ([3669e31](https://github.com/artemavrin/metobe/commit/3669e31754e04e54b1021328d4ec569bcb8a0a5a))

## [0.8.0](https://github.com/artemavrin/metobe/compare/v0.7.1...v0.8.0) (2026-11-06)


### Features

* periodic tasks — run a prompt on a schedule, get the result in the sidebar and by mail ([#103](https://github.com/artemavrin/metobe/issues/103)) ([03792c3](https://github.com/artemavrin/metobe/commit/03792c3fa49068ef643081b06f494468c7a910fe))

## [0.7.1](https://github.com/artemavrin/metobe/compare/v0.7.0...v0.7.1) (2026-11-03)


### Bug Fixes

* a request whose connection dropped before any answer is sent once more ([#99](https://github.com/artemavrin/metobe/issues/99)) ([4e33e7b](https://github.com/artemavrin/metobe/commit/4e33e7bebdc80fa45042834fb6a542eafc903bff))

## [0.7.0](https://github.com/artemavrin/metobe/compare/v0.6.0...v0.7.0) (2026-11-03)


### Features

* compact a long chat into a summary by a service model ([8645e55](https://github.com/artemavrin/metobe/commit/8645e556041975a7e4b15f6ab6b32cd84846430b))
* what's new for 0.7.0, and every version on a page of its own ([22f85f8](https://github.com/artemavrin/metobe/commit/22f85f87285b210eb190fb70398979589785b80b))


### Bug Fixes

* earlier answers' reasoning is not sent again either ([7b5e59a](https://github.com/artemavrin/metobe/commit/7b5e59a23114397fd9f2644fb831c5970ff3664b))
* earlier questions' tool results are not sent again with every step ([2a9d032](https://github.com/artemavrin/metobe/commit/2a9d0321c66e2413aa68f9a4aa46d14efa463ef6))

## [0.6.0](https://github.com/artemavrin/metobe/compare/v0.5.1...v0.6.0) (2026-11-03)


### Features

* a map of a long chat at its left edge ([183598c](https://github.com/artemavrin/metobe/commit/183598c5a212de3404974fd730d8741d54e59992))
* a new chat greets you by the hour, under a night sky ([183598c](https://github.com/artemavrin/metobe/commit/183598c5a212de3404974fd730d8741d54e59992))
* instructions for the model on an MCP server, seen by the model only ([183598c](https://github.com/artemavrin/metobe/commit/183598c5a212de3404974fd730d8741d54e59992))
* share a chat with the team by link — read-only, continued in your own copy ([183598c](https://github.com/artemavrin/metobe/commit/183598c5a212de3404974fd730d8741d54e59992))
* sources on your own hardware are marked local ([183598c](https://github.com/artemavrin/metobe/commit/183598c5a212de3404974fd730d8741d54e59992))
* the chat's header renames the chat in place and shares it ([183598c](https://github.com/artemavrin/metobe/commit/183598c5a212de3404974fd730d8741d54e59992))
* the model asks what only you know before it answers ([183598c](https://github.com/artemavrin/metobe/commit/183598c5a212de3404974fd730d8741d54e59992))
* the sidebar's new chat is a pencil by the logo, and the logo leads home ([183598c](https://github.com/artemavrin/metobe/commit/183598c5a212de3404974fd730d8741d54e59992))
* what's new after an update — a tour of the version with live demos ([183598c](https://github.com/artemavrin/metobe/commit/183598c5a212de3404974fd730d8741d54e59992))


### Bug Fixes

* a chat's title does not wait on a source that is down ([183598c](https://github.com/artemavrin/metobe/commit/183598c5a212de3404974fd730d8741d54e59992))
* a file with NUL characters no longer breaks its message ([183598c](https://github.com/artemavrin/metobe/commit/183598c5a212de3404974fd730d8741d54e59992))
* an answer always ends in words, even when the model runs out of steps ([183598c](https://github.com/artemavrin/metobe/commit/183598c5a212de3404974fd730d8741d54e59992))
* long chat titles fade at the edge from the first frame ([183598c](https://github.com/artemavrin/metobe/commit/183598c5a212de3404974fd730d8741d54e59992))

## [0.5.1](https://github.com/artemavrin/metobe/compare/v0.5.0...v0.5.1) (2026-10-30)


### Features

* save a conversation's way of working as a personal skill ([#82](https://github.com/artemavrin/metobe/issues/82)) ([919b83b](https://github.com/artemavrin/metobe/commit/919b83b16e75065920dab0dc58a3b2b0e39b73d7))
* sort a source's models by price ([#87](https://github.com/artemavrin/metobe/issues/87)) ([a90e7f2](https://github.com/artemavrin/metobe/commit/a90e7f2b87185299d77768262ac3e4838017fd4c))


### Bug Fixes

* a clearer sign-in to an MCP server from the chat ([#86](https://github.com/artemavrin/metobe/issues/86)) ([f7b473c](https://github.com/artemavrin/metobe/commit/f7b473c7e2f879b1e7f34817ae9246a1cb4de041))
* chat titles in the user's language, and no «User's first message» ([#88](https://github.com/artemavrin/metobe/issues/88)) ([409e8b1](https://github.com/artemavrin/metobe/commit/409e8b1c82a2a9852f819bad41d56c7dd2caaad0))

## [0.5.0](https://github.com/artemavrin/metobe/compare/v0.4.0...v0.5.0) (2026-10-29)


### Features

* add updater service with rollback ([#85](https://github.com/artemavrin/metobe/issues/85)) ([fd49770](https://github.com/artemavrin/metobe/commit/fd49770ebbccfd9aeb67135b6a23bb2098f69fef))
* personal skills screen and Skills submenu in the + menu ([#81](https://github.com/artemavrin/metobe/issues/81)) ([af38650](https://github.com/artemavrin/metobe/commit/af38650f897f6f5fd8afde789c40f6e6ab4f4b07))
* usage overview with periods, and team usage for admins ([#84](https://github.com/artemavrin/metobe/issues/84)) ([6969446](https://github.com/artemavrin/metobe/commit/6969446a3af5a90891362ac6254879b2097b8576))

## [0.4.0](https://github.com/artemavrin/metobe/compare/v0.3.0...v0.4.0) (2026-10-14)


### Features

* «Доступ» — what people may connect by themselves, and their mail's default confirmations ([543be71](https://github.com/artemavrin/metobe/commit/543be71bd6c5bea228a78743a2941119d1423db9))
* «Мои файлы», and drafts nobody sent go after a day ([6d9eeeb](https://github.com/artemavrin/metobe/commit/6d9eeeb82c83ed381d75e6d4253e445d5fa9e5cf))
* ↑ edits the last question, and answers take a vote ([5283e5f](https://github.com/artemavrin/metobe/commit/5283e5fe849702a7f9b97d88d7a897c5d045bffd))
* ⌘K searches chats and settings in the chat's sidebar ([1043d0c](https://github.com/artemavrin/metobe/commit/1043d0c1a3b0089229640b0dbbf0eb18ebeeb7f5))
* a skill is kept whole — pictures the model sees or gets described, scripts it reads but does not run ([7d3d783](https://github.com/artemavrin/metobe/commit/7d3d7831630a87c759f454bdaadb32fe00b45d8f))
* skills core — import an Agent Skills folder, the organization's and each user's own ([89a2283](https://github.com/artemavrin/metobe/commit/89a22832910a1a44accf26bdaed0c28da19aeb86))
* skills in the chat — pick one with /, the model loads it when a question needs it ([d03c057](https://github.com/artemavrin/metobe/commit/d03c057ba1b8d8fe10e40cdc9f53632d451f7c1f))


### Bug Fixes

* a skill marked disable-model-invocation is only the user's to call with / ([ae44c34](https://github.com/artemavrin/metobe/commit/ae44c349370de8710977f0782ceb7093048eec3b))
* shortcut hints in this computer's keys, and none on a touch screen ([969f0ec](https://github.com/artemavrin/metobe/commit/969f0ecf20fb408816ddeb28e9c1492785bb6b37))
* the model palette closes on a phone — a cross where the esc hint was ([4879597](https://github.com/artemavrin/metobe/commit/48795972740d51ea04dd82e3efcd7d19d3a0a6cb))
* the small things from the M7 audit — phone prompt, figures in tables, «инструмент» ([fb4dd42](https://github.com/artemavrin/metobe/commit/fb4dd423e23fa2186992fe01c2bc3604fc13c632))
* what the screen audit found — a server deleted in one click, bare 404s, a cut-off menu ([9004566](https://github.com/artemavrin/metobe/commit/900456620e5fbc23baca4241a8c12a344519e78d))

## [0.3.0](https://github.com/artemavrin/metobe/compare/v0.2.0...v0.3.0) (2026-10-07)


### Features

* «connect X to go on» in the chat, and your own mail over SMTP and IMAP ([#46](https://github.com/artemavrin/metobe/issues/46)) ([daeb4f4](https://github.com/artemavrin/metobe/commit/daeb4f4b083f7a8a02235d50f3dde49b0f8b6321))
* «Подключения» — each user's own MCP credentials; OAuth in the provider's window ([#33](https://github.com/artemavrin/metobe/issues/33)) ([8203c78](https://github.com/artemavrin/metobe/commit/8203c781b4e2f095175c841d4144c85ec319a3a4))
* a draft that looks like a password or a key says so; the M4 docs follow the code ([#58](https://github.com/artemavrin/metobe/issues/58)) ([1802d38](https://github.com/artemavrin/metobe/commit/1802d3828b6685449a49d900042286dbb5277a83))
* a new chat opens on a welcome with the Hairline inbox, sources and ([afc9f4e](https://github.com/artemavrin/metobe/commit/afc9f4ef38eccbc1591ab8f87078cf0cc2c1521d))
* a new chat opens on a welcome with the Hairline inbox, sources and the last chats ([c348462](https://github.com/artemavrin/metobe/commit/c348462b59a75e0a9bd2135613a85e63fae0de07))
* a reloaded page rejoins the answer, history is trimmed to fit, tables group, and the agent has a clock ([#52](https://github.com/artemavrin/metobe/issues/52)) ([ea34c9f](https://github.com/artemavrin/metobe/commit/ea34c9fc6d4b98875c514a1742d1950d6f94e943))
* an invitation for no address checks the mailbox by a code; invitations go by mail; codes are rate-limited ([9de0600](https://github.com/artemavrin/metobe/commit/9de0600b53c481b795a6315d7f0975afa2669326))
* an MCP server's optional description tells the model what the service is for ([#39](https://github.com/artemavrin/metobe/issues/39)) ([4377eb3](https://github.com/artemavrin/metobe/commit/4377eb314526f553cd31d66bbb8453578ea81963))
* anyone with an address on a listed domain signs in by themselves ([882d95a](https://github.com/artemavrin/metobe/commit/882d95a5ede535e14d79d5199524a68a03daf3be))
* attachments — files in the composer, read by the model through a tool, described by a Vision model ([#57](https://github.com/artemavrin/metobe/issues/57)) ([d8482bf](https://github.com/artemavrin/metobe/commit/d8482bf97a8023c41ddd1d0f58b92ce2890d6088))
* charts and tables take their numbers from tool results; key figures widget ([9da1926](https://github.com/artemavrin/metobe/commit/9da1926e872285eed08fa5ad98452383e6b94faf))
* charts in answers — the model streams points into bars, lines, areas and pies ([#34](https://github.com/artemavrin/metobe/issues/34)) ([252f49c](https://github.com/artemavrin/metobe/commit/252f49cde9b117de2e5ef7ad4e1871a35d430248))
* charts on evilcharts (ECharts) in a new palette, with every kind the model may want ([#47](https://github.com/artemavrin/metobe/issues/47)) ([c0d09f8](https://github.com/artemavrin/metobe/commit/c0d09f88376bd45fa898ab654af89d9caea6cfe8))
* chat core — schema, POST /api/chat (M3.1) ([#23](https://github.com/artemavrin/metobe/issues/23)) ([ee557c3](https://github.com/artemavrin/metobe/commit/ee557c3c2b1fd58ad2004609a2f0a742a01e941e))
* chat message limits by role, and unconfirmed accounts that do not linger ([7da7216](https://github.com/artemavrin/metobe/commit/7da7216c3c0b8104d57c61e3981cfc55672b0cc6))
* chat screen — shell, thread, composer «Щелчок» (M3) ([#26](https://github.com/artemavrin/metobe/issues/26)) ([3849a50](https://github.com/artemavrin/metobe/commit/3849a502113ff70eb3db8b2cc03b9af485d09246))
* chat thread — toolbars, honest status, reasoning, config:changed ([#29](https://github.com/artemavrin/metobe/issues/29)) ([77928c1](https://github.com/artemavrin/metobe/commit/77928c15b8bfe25dd30b12581e49eb6d75570d2d))
* encrypted secrets store with a key canary and rotation ([#9](https://github.com/artemavrin/metobe/issues/9)) ([2d70863](https://github.com/artemavrin/metobe/commit/2d708637e75df8c8195dab2f01a8739cede57b3b))
* file storage — the bundled SeaweedFS or your own S3, chosen at install ([#56](https://github.com/artemavrin/metobe/issues/56)) ([b99c86c](https://github.com/artemavrin/metobe/commit/b99c86c8e6c4eebdb01a25ff3c31c6abfaa5d5ab))
* language and region per user — next-intl with cookies, no locale in URLs ([#6](https://github.com/artemavrin/metobe/issues/6)) ([b6ab4a2](https://github.com/artemavrin/metobe/commit/b6ab4a2cf4c817f5957ec5e28878d0f8cd2e83d3))
* MCP servers — catalog, @ mentions in the chat, sign in from the chat, work block ([#30](https://github.com/artemavrin/metobe/issues/30)) ([af7c383](https://github.com/artemavrin/metobe/commit/af7c383141a0550b499611ec26d24cdbbbd3f0ad))
* model discovery from the sources themselves, exact prices per any unit ([#13](https://github.com/artemavrin/metobe/issues/13)) ([dbf1585](https://github.com/artemavrin/metobe/commit/dbf15851e74e3a52322a67c89c241ebddb18e46e))
* model picker — favorites, palette ⌘/, model peek (M3, P3) ([#27](https://github.com/artemavrin/metobe/issues/27)) ([1d280e4](https://github.com/artemavrin/metobe/commit/1d280e4b5e10849de068989bd9569ef71f9a2451))
* onboarding — source, key, models, «Metobe готов» (M2 6d) ([#21](https://github.com/artemavrin/metobe/issues/21)) ([224032b](https://github.com/artemavrin/metobe/commit/224032b78c82acc5bee25d6d02fcedef31446c13))
* one account screen, an account menu in the sidebar, and the profile behind them ([#48](https://github.com/artemavrin/metobe/issues/48)) ([c78df8e](https://github.com/artemavrin/metobe/commit/c78df8ee91d34316557fe1cf82311de1fc4f361c))
* outgoing network with proxies (routes, HTTP/SOCKS5, checks) ([#11](https://github.com/artemavrin/metobe/issues/11)) ([0a0ee44](https://github.com/artemavrin/metobe/commit/0a0ee4487d80231170c72646a39a227511f398d6))
* pin, rename and delete a chat, and a long title slides on hover ([#49](https://github.com/artemavrin/metobe/issues/49)) ([2ed4568](https://github.com/artemavrin/metobe/commit/2ed456862264b426005ddd77e34e95eb3ee2ea3e))
* providers screen — makers apart from sources, their names, logos and models ([#18](https://github.com/artemavrin/metobe/issues/18)) ([7863e99](https://github.com/artemavrin/metobe/commit/7863e995fc4def284c3615359fe5995165a6d2a0))
* proxies screen — add by address, real checks, what goes through, domains ([#19](https://github.com/artemavrin/metobe/issues/19)) ([1bdc0af](https://github.com/artemavrin/metobe/commit/1bdc0afb83c31551013114e344284cf34531e85a))
* reasoning in a window a few lines high — the newest line in view, the edges fading ([#37](https://github.com/artemavrin/metobe/issues/37)) ([eb454b6](https://github.com/artemavrin/metobe/commit/eb454b67c549d89442bd912f78d38126d702bebd))
* schema for sources, providers, models and model runs ([#10](https://github.com/artemavrin/metobe/issues/10)) ([4eff7e8](https://github.com/artemavrin/metobe/commit/4eff7e8e8984aa64b014937110762d14a96b03c1))
* service models — chat titles from a model of the admin's choice ([#28](https://github.com/artemavrin/metobe/issues/28)) ([4f27023](https://github.com/artemavrin/metobe/commit/4f27023cb05bcbbc5efc8d1c248fd12978a1aa4a))
* settings shell — one menu array, user and admin levels, appearance and region ([#14](https://github.com/artemavrin/metobe/issues/14)) ([892e819](https://github.com/artemavrin/metobe/commit/892e819506edfe49534446ce423f3845b696d600))
* show what the files take as one bar split by kind ([ae5c0ea](https://github.com/artemavrin/metobe/commit/ae5c0ea20d36975b867db491fd3b10b0326e7421))
* sign-in pages redesigned — form beside a rotating brand panel ([#15](https://github.com/artemavrin/metobe/issues/15)) ([644e77a](https://github.com/artemavrin/metobe/commit/644e77a3acd8bef17b95ef5950df3fcc2228bc44))
* source providers — AI SDK models built from sources, keys and routes ([#12](https://github.com/artemavrin/metobe/issues/12)) ([bcf4785](https://github.com/artemavrin/metobe/commit/bcf4785d44c38582f804d5d23b841faaaed5d7a5))
* sources core — real checks, proxy auto-pick, key replace, delete with secrets ([#16](https://github.com/artemavrin/metobe/issues/16)) ([2fa1f1f](https://github.com/artemavrin/metobe/commit/2fa1f1f1c1e9e4f058958268785835672b03e76b))
* sources screen — connect with checks, drill-in list, models and prices ([#17](https://github.com/artemavrin/metobe/issues/17)) ([66510c0](https://github.com/artemavrin/metobe/commit/66510c036732b94b1076788078d02ba8273ae76d))
* tables in answers — the model streams rows into a sortable, filterable grid ([#31](https://github.com/artemavrin/metobe/issues/31)) ([89ec7ee](https://github.com/artemavrin/metobe/commit/89ec7ee326236a8f1e499d17d3db2dad65199809))
* the codes for changing the email come in the same letter as the sign-in code ([386acba](https://github.com/artemavrin/metobe/commit/386acba03ab44bf1f59ea973d777c5c570f97829))
* the composer is one line that grows, with «+» for what a question brings along ([#38](https://github.com/artemavrin/metobe/issues/38)) ([dd663b1](https://github.com/artemavrin/metobe/commit/dd663b115992d0c7f9fd3175d171bed4823d704f))
* the model searches the web and reads pages, set up in /settings/search ([#42](https://github.com/artemavrin/metobe/issues/42)) ([2122e32](https://github.com/artemavrin/metobe/commit/2122e3284ed4eacd9267e9400f975ed459c6cd85))
* the service's own mail in the settings, and a sign-in letter made with React Email ([4cd4883](https://github.com/artemavrin/metobe/commit/4cd4883e6b98143c2b58e78e3364e15c74aaa361))
* the storage screen — where the files live, whether the storage takes a file, and what they take ([46e46ed](https://github.com/artemavrin/metobe/commit/46e46ed9c3ce53ee72e3875efb067272ba6a33d0))
* the work of an answer as a ribbon of steps, and the chat being named runs through letters ([#51](https://github.com/artemavrin/metobe/issues/51)) ([fa3dc6e](https://github.com/artemavrin/metobe/commit/fa3dc6e3bf0e0c8bd005f2d35a13de57c4d1f059))
* turn a person's account off, and hand them a one-time sign-in link ([3ae098b](https://github.com/artemavrin/metobe/commit/3ae098b41b4ba5e2453eb8734e6acda530562042))
* users and invitations — the people of the service, a link that takes a new one in ([#59](https://github.com/artemavrin/metobe/issues/59)) ([72b1740](https://github.com/artemavrin/metobe/commit/72b17402f1a95cb772b3543dda4e256ecf361424))


### Bug Fixes

* «stop» stops the model on the server; a left answer is saved whole ([#44](https://github.com/artemavrin/metobe/issues/44)) ([cf75f9d](https://github.com/artemavrin/metobe/commit/cf75f9def6be8c536c529397caded6471392bf8d))
* a proxy counts as working when any IP echo answers through it ([#40](https://github.com/artemavrin/metobe/issues/40)) ([cad8e3c](https://github.com/artemavrin/metobe/commit/cad8e3c8120d01579d85f7e6098180bcd5bda5a3))
* an answer cut by the step limit still answers ([#41](https://github.com/artemavrin/metobe/issues/41)) ([2d405ee](https://github.com/artemavrin/metobe/commit/2d405ee58f4a565a7e71434346de79078c791234))
* an answer's cost is the sum of all its steps, and a stopped answer counts what it had used ([#50](https://github.com/artemavrin/metobe/issues/50)) ([1c179f3](https://github.com/artemavrin/metobe/commit/1c179f37a978f88eed0d96635a7cd3002e68a324))
* count the daily chat limit from the first message, not by the person's calendar day ([a121987](https://github.com/artemavrin/metobe/commit/a121987cee0bba80887b4d0d884731b7ed9503fa))
* MCP credentials — no password characters anywhere, the shared account's form in the settings' style ([#32](https://github.com/artemavrin/metobe/issues/32)) ([0a88e0c](https://github.com/artemavrin/metobe/commit/0a88e0c23b546846cd68a9d8a4e6d0885e5ab439))
* MCP servers follow the thread; a big server's tools load on demand ([#35](https://github.com/artemavrin/metobe/issues/35)) ([2efcd47](https://github.com/artemavrin/metobe/commit/2efcd47792f365cd505124286a406d0e15272f82))
* region selects show plain values, «auto» as a quiet tag ([#8](https://github.com/artemavrin/metobe/issues/8)) ([9ac5ab0](https://github.com/artemavrin/metobe/commit/9ac5ab0e500251094193c4f8b25c3dbe6fea47d8))
* say plainly what removing a domain or a person does ([757121d](https://github.com/artemavrin/metobe/commit/757121d7ebf877367f5f2b736f5c132521ff668c))
* settings open on the menu's first item — «Язык и регион», now at the top ([#20](https://github.com/artemavrin/metobe/issues/20)) ([7d92b93](https://github.com/artemavrin/metobe/commit/7d92b939995e92fd66deac30790193f247a68cd2))
* shorter, plainer copy for sign-in, mail, users and storage ([3bff70a](https://github.com/artemavrin/metobe/commit/3bff70a9d43fa7bc9e40b6ea1a09c328ed63dc89))
* the @ menu keeps its highlight — the arrows no longer snap it back to the first row ([#36](https://github.com/artemavrin/metobe/issues/36)) ([4769ae7](https://github.com/artemavrin/metobe/commit/4769ae7087a76befb67af9e8c7c70a3b2f210e83))
* widgets from a cut tool result, retyped numbers, and failed attempts ([b9173cd](https://github.com/artemavrin/metobe/commit/b9173cda9c47c86e5bfae0d7c458f4081c1e4a84))

## [0.2.0](https://github.com/artemavrin/metobe/compare/v0.1.1...v0.2.0) (2026-09-24)


### ⚠ BREAKING CHANGES

* existing installs must rename PURR_* to METOBE_* in .env and set COMPOSE_PROJECT_NAME=purr plus POSTGRES_DB/USER/PASSWORD to the old values to keep their volumes and database (see DECISIONS D30).

### Features

* rename the project to Metobe ([#4](https://github.com/artemavrin/metobe/issues/4)) ([4669309](https://github.com/artemavrin/metobe/commit/4669309d97e0ad57880486fbfabeb783f3ffbd21))


### Bug Fixes

* provider list keeps its order and selection when models are toggled ([c09e5d8](https://github.com/artemavrin/metobe/commit/c09e5d8fe5ead71d513ee7bb36bd759e683b53bd))

## [0.1.1](https://github.com/artemavrin/purr/compare/v0.1.0...v0.1.1) (2026-09-23)


### Bug Fixes

* **install:** keep docker off stdin under curl | bash ([db6d2c1](https://github.com/artemavrin/purr/commit/db6d2c171a33422944534f0351de7dd7efa24b88))

## 0.1.0 (2026-09-23)


### Features

* add contracts, db, core packages with cli, worker and health check ([54d3910](https://github.com/artemavrin/purr/commit/54d391045865a3f44432fe69e2be7b806f775cbf))
* **auth:** passwordless sign-in with email codes and claim flow ([cefdbb1](https://github.com/artemavrin/purr/commit/cefdbb16b2d9c7c3b16727da1f3a5b7671ced75b))
* docker image, install script and CI ([7377d99](https://github.com/artemavrin/purr/commit/7377d998d0538be078c962dfaa3a5e56856f1880))
* one-line installer and release-based image publishing ([bd66fbb](https://github.com/artemavrin/purr/commit/bd66fbbe3623876db3bf1e6054cb81be464ec57b))
* **ui:** design system on shadcn and ReUI with ReUI charts
* **web:** add dev-only design system showcase ([8fb621b](https://github.com/artemavrin/purr/commit/8fb621b1bc8b2eb283024e063f5ce3cf9f48dce2))


### Bug Fixes

* **auth:** make the sign-in code input controlled ([97de1d7](https://github.com/artemavrin/purr/commit/97de1d7740fbf9dbf27704904f9b2a7cd35e6183))
* **tsconfig:** use bundler resolution for the UI package ([e13f1ef](https://github.com/artemavrin/purr/commit/e13f1ef1c1e1923a81b7979f54445003e8bdea14))
