# CLAUDE.md

Notes for coding agents working in this repository.

## javascript-build

This is a [javascript-build](https://github.com/craigahobbs/javascript-build#readme) package. Read the javascript-build
skill before running tests, lint, or coverage, changing the Makefile, adding or upgrading a dependency, optimizing or
simplifying code, or preparing a release:
[`../javascript-build/SKILL.md`](../javascript-build/SKILL.md) if that file exists, otherwise
[the raw source](https://raw.githubusercontent.com/craigahobbs/javascript-build/main/SKILL.md).

Local Makefile overrides - the package has no `lib/`: the application is `static/`.

- `GHPAGES_SRC` - `build/app/`
- `USE_JSDOM` - jsdom is a development dependency
- `commit` also depends on `app`
- `LINT_ARGS` - `static/` and `test/` are linted
- `COVER_ARGS` - `static/` and `test/` are covered
- `JSDOC_ARGS` - the documentation that's built (it isn't published) is the application's modules'

Package-specific targets:

- `make app` - assemble the deployable static application into `build/app/` (used by gh-pages)
- `make run` - `make app`, then `python3 -m http.server --directory build/app` (for the user, not for a coding agent -
  it starts a server that never returns)
- `make icons` (javascript-build's, `USE_ICONS`) - render the icon, `static/favicon.svg`, into its PNG files
  (`static/*.png`: the favicon's fallback, the home screen's, and the manifest's) - after changing the icon

## Responsible Maintenance

This project follows [Responsible Maintenance](https://craigahobbs.github.io/responsible-maintenance/): 100% unit test
coverage, minimal total dependencies, pedantic static analysis, and no unused code. The javascript-build skill says how
each is carried out here. After a meaningful code change, run its profile-guided optimization loop and then its
simplification loop.

## What Plunk is

Plunk is a jukebox that writes its own songs - a player of albums and songs, a way to have an AI model write songs and
albums (a prompt to copy into a chat with a model, and the model's reply to paste back - see "Writing songs"), and a
way to try out music genres. It's published at https://craigahobbs.github.io/plunk/.

It plays its songs with [picosong](https://github.com/craigahobbs/picosong#readme) (`../picosong`, if it's there) -
the song library: the song and album models, their validation, Song Markdown, the synthesizer, which renders a song to
audio and streams it as it renders, and the song-writing skill and its styles. picosong was Plunk's library - the two
were one repository, and this one's history is the application's files' (picosong's history has the rest, and its
`CLAUDE.md` says how the library works - read it before changing how Plunk plays). Plunk was first built as a BareScript
application, MusicJukebox, and rebuilt in JavaScript so that a song plays as the browser's audio (see "Playback").

There is no bundler and no framework - the browser loads the ES modules as they are. The application imports its
dependencies by package name: `picosong` (`picosong/lib/<module>.js`), `bare-script` (its `lib/include.js` has the
Schema Markdown, Markdown, and URL functions - the URL parameters, and an original's Song Markdown), and `picovox` (speech
synthesis - reading aloud).

`make app` lays out `build/app/` as it's published: `static/`'s files (so the application is `app/`) and the
dependencies, each a package (`bare-script/`, `picosong/`, `picovox/` - picosong's has the styles' data,
`picosong/styles.json`, which the application fetches). It rewrites the package imports as relative imports (any
`from '<package>` in a file of `app/` or `*/lib/` - so text that isn't an import mustn't look like one: see `siteFiles`,
and the test that checks the application's and picosong's files). The package isn't published to npm (`plunk` is
taken) - it's private.

A change that needs a change to the library is two changes: picosong's, released (its version, on npm), and then
Plunk's, with the dependency's new version. To try an unreleased picosong, install it from its directory
(`npm install --no-save ../picosong`).

## Code architecture

The application, `static/app/`:

- `static/app/app.js` - the application (`Plunk`): its state, its views, and its event handlers
- `static/app/output.js` - the audio output (`Output`): the audio context that all of the application's sound plays in
- `static/app/player.js` - the player (`Player`): the queue, the songs' audio, and the Media Session
- `static/app/library.js` - the albums (`Library`): the user's, in local storage (and an album's website's album,
  built in)
- `static/app/artwork.js` - a song's or an album's artwork as SVG elements, and as an image for the media controls
- `static/app/voice.js`, `static/app/voiceWorker.js` - reading aloud: PicoVox's speech, streamed from a web worker
- `static/app/site.js` - an album's website: its files, and the tarball of them
- `static/app/genres.js` - the genres (the styles' data is picosong's `styles.json`): a song's genre's
  family (`Genres.family` - a genre is the song's own text, but it has its style's name, as the skill asks, or its
  family's: "Swing Jazz" is Swing's, a Jazz style), and an album's genres by family (`albumGenres` - its primary first).
  There's no genre field but the song's - an album's genres are its songs'.
- `static/app/reply.js` - a model's reply of JSON: its JSON object (`replyParse`), and the error of one that isn't JSON
- `static/app/sounds.js` - the sound check: hear one instrument at a time
- The song format's documentation isn't the application's - it's picosong's, published with it (Song Markdown's guide,
  and the song and album models). The header's "Song format" tab is a link to it (`songFormatURL`, in
  `static/app/app.js`), opened in another tab, so that the music plays on. An original's Song Markdown is shown as a
  code block, highlighted as Markdown (bare-script's highlighter, whose colors are the stylesheet's
  `--barescript-color-highlight-*`).
- `static/app/elements.js` - the element model renderer (`renderElements`) - a view is a function that returns element
  models
- `static/app/params.js` - the URL parameters
- `static/app/offline.js` - the service worker's registration (`offlineRegister`), and a new version's update (see
  "Offline")
- `static/app/views.js` - the library view (its tabs - "My Library", the user's albums, and "Plunk Originals"), the
  Plunk Originals' views, the album view (its "Close" is back to the library, as it was shown), the Now Playing view
  ("Playing" - the playing song, its controls, and its description, "Up next" - the queue, whose songs play now, move,
  and are removed - and "Recently played"; the player's bar isn't shown with it, and the bar's artwork and title link
  to it), and the player's elements. The library and the originals are lists of albums
  (`albumListElements`) under a toolbar of one line (on a phone, two): the library's "Play All", "Shuffle", and
  "Load", the layout - cards (the default), or details (each album's genres, its notes' first paragraph, and its songs,
  shown when they're opened, with their descriptions; the notes and the descriptions are read aloud) - the genre family
  (a select - the library's "Play All" plays the family's songs), and the order of the titles (A-Z or Z-A). They're the
  URL's (`layout`, `genre`, and `sort`), and a link from a list, and back to it, keeps them (`listParams`).
- `static/app/viewCreate.js` - the create view: a song or an album is described, its prompt is copied, and the model's
  reply is pasted and loaded

`static/` also has the page (`index.html`), the stylesheet (`app.css`), the data that's fetched (the Plunk Originals,
`data/originals/*.md` - the style guides are fetched from picosong's package, `picosong/styles.json`), the service
worker (`sw.js`), the application's manifest (`manifest.webmanifest`), and the icons.

Tests use `node --test`, and are in `test/`, with `windowMock.js` (the media element, workers, object URLs, intervals,
and the Media Session), `appMock.js` (a jsdom window with them all, a clipboard, and a running application),
`audioMock.js` (Web Audio contexts that record what's scheduled - it was picosong's tests', and is the application's
copy: it has what the application's tests use), and `util.js` (the styles' data, the song, album, and artwork fixtures,
a storage, and the element model finders).

The test files are covered too - a test helper that's never called fails the gate. The mock offline context has no
audio worklet, so a rendering in the tests is one block (the fallback).

## Conventions

- The unit tests must pass with 100% coverage - `make commit` fails otherwise.
- Every song is a song model, and every album an album model (`songTypes`). A song or an album from outside the
  application - a loaded file, a model's reply, an album's website's album - is validated before it's played. The
  user's stored albums aren't validated again when they're loaded, if the library stored them (`storageCheck`, in
  `static/app/library.js`) - validating a song takes tens of milliseconds, and a library has many. Add one to `checkVersion`
  when the models change what's valid. Albums that can't be stored (the browser's storage is full) are the library's
  until the page is closed, and a notice says so for as long as they can't be (`Library.storeError`).
- The Plunk Originals (`static/data/originals/`, listed in order by `originalsFiles` in `static/app/app.js`) are albums
  written by models with picosong's song-writing skill - each a Song Markdown file, exactly as `albumMarkdownString` writes it (its test
  checks that each is listed, valid, and written so - regenerate a changed one with the writer, never by hand). They're
  fetched in parallel when the application starts, and parsed without being validated. A player could play each of their
  parts (`songPlayability` - tested), but for Jukebox Originals', which play as MusicJukebox played them. The library is the originals
  until the user has an album, and an original's artwork or title adds a copy of it to the user's albums (one of its
  title isn't added again) and opens it. "Jukebox Originals" is MusicJukebox's songs - its artwork is the Plunk logo
  (a note landing in a pool, its ripples spreading).
- A song is written as a songwriter thinks of it - chords, parts that repeat, a melody, and an arrangement - not as a
  piano roll. The models are picosong's, and fully structured: no string has a format of its own that the application
  parses.
- Song Markdown is another text of the same models - not another model. It's what a model writes (the published skill,
  and a request's prompt): about half of the JSON's characters, and none of its brackets, so a model writes it more
  reliably. The application loads it (a file, or a reply that's pasted) as it loads JSON, and a song is still stored,
  saved, and played as its model. A song's Song Markdown text reads back as the same song, exactly - "Jukebox
  Originals" is tested so (in picosong) - and there is one way to write each thing: the parser is strict, and its
  errors say the line and what to write instead. picosong's `node tools/songmd.js <file>` converts a file either way.
- Songs and albums are known by their model objects, not by indexes - the player's queue, what the create view
  loaded, and the library's methods all take the objects. Only a URL has indexes.


### Playback

- A song is rendered to audio and streamed as it's rendered - picosong's (`renderAudio`, `SongAudio`, `SongPlayback`).
  It's stereo, at 44,100 Hz, and it starts as soon as its first block is rendered - tens of milliseconds. Its
  instruments are loaded before it's rendered - each is fetched once, and the application fetches all of them in the
  background once its page is shown (`Plunk.loading`), so only a song that's played in the page's first moments waits
  for its own.
- Renders aren't identical sample for sample - the synthesizer's noise is `Math.random`.
- All of the application's sound plays in one audio context (`Output`, at the songs' sample rate, created at the first
  click - a browser lets audio start only at one): the music into its `music` node, which is quieter while a voice
  reads (`duck`), the voice into its `voice` node (louder than the speech, and limited - speech is quieter than a
  song), and the sound check into its `main` node. A silent looping media element plays with
  it, so that the browser treats the page as playing media (its Media Session, the media keys, playing on in the
  background). On iOS the context's output plays through the media element (a `MediaStreamDestination`), and the audio
  session is `playback` - so it plays with the ringer switch silent, and with the screen locked. The output is held
  while something plays (`hold` and `release` - the music, the voice, the sound check) - holding it starts it, at a
  click, and when nothing holds it, the element is paused and the context suspended. A context that the browser closed
  or interrupted is created again at the next click.
- A song's audio (`SongAudio`) is kept for the playing song, the next, and the songs played last (`Player.audios`) - a
  song that's played again, or sought, starts at once. Seeking plays a new `SongPlayback` from the time; pausing stops
  it. The playback schedules its blocks ten seconds ahead, on the audio clock.
- The next queued song starts at the playing song's end on the audio clock, with no gap: when the playing song's last
  block is scheduled, its end is known, and the next song's playback (`Player.following`) is created to start then -
  its rendering starts about ten seconds before the end, so a page in the background still has it. The player adopts
  it when the playing song ends.
- The player's state is stored (`Player.store` - local storage's `plunk.player`: its song, its time, its queue, and
  the songs played, each a song's index in the library's songs and its title), as it changes, every few seconds as it
  plays, and as the page is hidden. A page that's loaded again has its song paused at its time - a click plays it (a
  browser starts audio only at one) - and a song that isn't the library's song of its index and its title isn't
  restored.
- The Media Session's position is set by the player (`updatePosition`) - there's no media element of the song's to
  set it.
- The sound check's notes are played live, in the output's context. The voice's speech is PicoVox's `stream`, taken in
  a web worker and played a block at a time.
- Not verifiable here: the lock screen and background play on a phone, and the media keys on a desktop - try them on a
  device, from the published site (https), after changing the output.

### Offline

Plunk installs as an application (its manifest) and runs offline - its service worker (`static/sw.js`) stores its files
when it's installed, and answers Plunk's requests from them (Plunk's page, with or without a query, is its
`index.html`). Everything that Plunk loads is its own origin's - its instruments and the voice's models too - so it
all works offline but a shared album's file (another site's) and the model that writes songs.

- The service worker is a classic script, not a module (a module service worker isn't every browser's), so it has no
  imports. Its test runs it as a module, with a mock `self`.
- `make app` writes its list of files (`build/app/precache.json` - every published file but the packages'
  documentation) and its version (the files' checksum, in place of `sw.js`'s
  `const version = 'development';` - a test checks that line). A file that the application loads is listed without
  anything more - one that it doesn't load (documentation) should be excluded there.
- A deploy that changes a file is a new version, which a browser installs beside the version that controls the page.
  The page says so ("A new version of Plunk is ready", `Plunk.update`), and its "Reload" has the new version take
  control (`skipWaiting`) and reloads the page - a page never has one version's files and another's (the application's
  modules and the libraries' lazy imports must match). A page that's shown again looks for a new version.
- An album's website doesn't register it - its files are Plunk's, from another origin.
- The manifest has no `id` - an ID is resolved against the site's origin, so `./` would be every craigahobbs.github.io
  application's (MarkdownUp's and SageRoad's, too), and installing one would replace another: Plunk's ID is its start
  URL.
- On iOS, the installed application (a home screen's) has storage of its own - not Safari's library.
- `static/` has no list of files, so served as it is, the service worker isn't installed - `make run` serves the
  built application, which has one.

### The page

- A view is a function of the application's state that returns element models (`static/app/elements.js`) - it's rendered
  whole when the state changes (`Plunk.render`). What's typed is the application's (`Plunk.inputs`, by the input's ID),
  and the input that has the focus has it again. The playing song's time is updated in place (`Plunk.renderTime`).
- The view is the URL's (`static/app/params.js`) - links are plain links, and the browser's back button works. A view's
  state that isn't the URL's (a delete to confirm, a title being edited, a notice) is `Plunk.state`, and a navigation
  clears it.
- A notice (`noticeElements`) has its "Close" - an X in its top right corner - and it's a view's first element where
  the view has a "Close" of its own (the album view's), so that the two aren't taken for each other. A delete is
  confirmed in place of the buttons that it was one of (`confirmElements` - its question, "Delete", and "Cancel").
- The create view's prompts are written from the styles' guides, which are fetched when the application starts - the
  application has the view (and its tab) only if they're fetched. An album's website doesn't have it.
- The layout is the stylesheet's (`static/app.css`) - the page fits a narrow window (a phone) with media queries and
  wrapping. Look at a changed view at 390 pixels wide, as well as at desktop width.
- An album's website (`static/app/site.js`) is the application with one album (`new Plunk(window, {'albumURL': ...})`),
  read-only - its album (`siteElements`: its notes, "Play" and "Shuffle", and its songs, each with its description) and
  the Now Playing view, which closes to it. It's a small HTML file that loads the application's files from where Plunk
  is published (`siteURL`). Its files are another origin's, so the voice's worker is a module that a small module
  imports (`static/app/voice.js`), and the application's files are served with CORS (GitHub Pages does). An album file
  must stay loadable by later versions of the application - don't change the models in ways that make a valid album
  invalid. The website links back to Plunk (`Plunk.appURL` - where its application's files are), and its "download it"
  saves the album's file, to load in Plunk's library.

### Writing songs

Plunk doesn't write songs itself - a model that the user chats with does (Claude, say), and the songs go between the two
by copy and paste. Plunk once wrote them with a local Ollama, a step at a time (MusicJukebox's skill and create
modules, ported) - that's gone, and what's left of it is the skill's steps, which are now the text of picosong's
song-writing skill (its `SKILL.md`).

- The create view is the flow: describe a song or an album, "Copy Prompt", paste the prompt into a chat with a model,
  copy the model's reply, and "Paste and Load". The prompts are picosong's (`skill({request, kind, styles})`): "Copy
  Prompt" copies the short prompt - where the skill is published, and the request - for a
  model that can read the web, which reads its style's guide from the published `styles.json`. "Copy Full Prompt"
  copies the full prompt, which has all that a model needs: the request, the guides of the styles that the request
  names, and all of the song-writing skill.
- A model is asked for a Song Markdown file, if it can create one (a file or an artifact to download or copy), and
  otherwise for the Song Markdown in a code block - an album is a long reply to copy out of a chat. The skill also
  tells a model that can run code to write the notes itself - not with a program that generates them.
- A model's reply is a song file or an album file, and it's loaded as any file is (`Plunk.loadText`): "Paste and Load"
  reads the clipboard (where it can't be read, the reply is pasted into a text box), and "Load" - in the library, and
  in the create view - loads a file, for a model that wrote one. A reply may have text around it (a code fence). Song
  Markdown (it starts at its "# Song:" or "# Album:" heading - `findSongMarkdown`) is parsed strictly, and each error
  has its line. A reply of JSON (a model may still write one - after a Song Markdown heading, even) is parsed leniently
  and validated strictly: brackets
  that don't match are balanced (`replyBalance` - a model writes a song's thousands of brackets by hand, and miscounts
  them), and the last closing braces that are missing are added - the notice says what was repaired. A reply that
  still isn't JSON has an error that says what's wrong, and where (`replyError`) - a model that's told only that its
  reply isn't JSON writes the same reply again.
- A loaded album is one of the user's albums, and a loaded song is added to the album of the user's songs ("My
  Songs" - `Library.addSong` - which is created when there is none that has room), never to another of the user's
  albums. A song that's added to an album adds no card to the library, so the notice of what was loaded says where it
  is, and has its "Play" and "Open album" (`noticeElements`).
- A reply that's valid, but that a player couldn't play (`songPlayability` - a note out of its instrument's range, a
  step of more notes than its player plays, a phrase that never breathes), is loaded, and the notice says how many of
  its parts a player couldn't play - its "Copy Errors" copies them as a request to revise them. It's never an error:
  an album file stays loadable.
- A reply that isn't valid isn't loaded, and all of its errors are said - "Copy Errors" copies them as a request to
  correct them, to paste back into the chat. The correction is a copy and a paste, too.
- An album whose file is published - its `url`, a Song Markdown or JSON file's, set in the album's edit (an original's
  copy has its original's file's) - has a "Share" button, and so do its songs (in a song's details, and in the Now
  Playing view). A share link (`Plunk.shareLink`) is Plunk's URL with the file's (`#url=...`), and a song's has its
  title (`&title=...` - not its number: the sharer's copy of the album may not be its file's, if a song was deleted
  from it). "Share" copies the link, and nothing more (`Plunk.onShare` - if it can't be copied, the notice has it): a
  link is shared anywhere, as it is. Don't share with the system's share sheet (`navigator.share` - what's shared, and
  what its "Copy" copies, is the system's: macOS copied the page's icon), don't attach an image (Messages shows one as a
  bubble of its own, as wide as the message, whatever its size), and don't build a page of its own for each album or
  song. A message's link preview is Plunk's page's (the hash isn't sent to the server, so no album or song has a preview
  of its own) - its `og:` tags, in `static/index.html`, have no image, so Messages shows a line: its title, and its
  icon. Its icon (`static/favicon.svg`, and its PNGs - the apple-touch-icon is the preview's) is the logo drawn boldly -
  a note landing in a pool - so that it reads in a browser's tab; an album's website links it. Opening a share link
  loads the file into the library (`Plunk.loadShared` - not again, if the library has an album of its URL): an album's
  shows its album, and a song's has the song paused at its start in the Now Playing view (`Player.cue` - a click plays
  it, as a browser starts audio only at one), with a notice that it was shared (an album that has no song of its title
  is shown, and its notice says so). The file's host
  must serve it with CORS (GitHub's raw files and Pages do). An album without a URL has no share link - its album would
  have to be in the link.
- The album model's "unwritten" (the songs that an album whose writing was interrupted has yet to have) is the old
  writing engine's. Nothing reads it or writes it now - it's in the model so that an album file that has it stays
  valid, and an album's website leaves it out.
