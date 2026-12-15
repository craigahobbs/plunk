# Plunk

[![Responsible Maintenance](https://craigahobbs.github.io/responsible-maintenance/badge.svg)](https://craigahobbs.github.io/responsible-maintenance/)

**[Plunk](https://craigahobbs.github.io/plunk/) is a jukebox that writes its own songs.**

- **A player.** Albums of songs - the Plunk Originals, and your own, kept in the browser's local storage and saved to
  and loaded from files - played with the operating system's media controls (the lock screen, the keyboard's media keys,
  a headset's buttons).
- **A songwriter.** A model that you chat with - Claude, say - writes the songs and the albums. Describe a song, "Copy
  Prompt", and paste the prompt into a chat with the model - then copy the model's reply (it's Song Markdown), and
  "Paste and Load" it. The prompt points the model to the song-writing skill, and "Copy Full Prompt" has all of it, for
  a model that can't read the web.
- **A way to try out genres.** The song-writing skill has a guide for each of over a hundred styles - its harmony, its
  form, its instruments, and its groove.
- **An album's website.** "Download website" makes a small website that plays just one album, to host anywhere. It
  links back to Plunk, and its "Download album" saves the album's file, to load in Plunk.

Plunk plays its songs with [picosong](https://github.com/craigahobbs/picosong#readme) - a song model, written as a
songwriter thinks of it, its synthesizer, which renders a song to audio in the browser and streams it as it renders,
and the song-writing skill. Its other dependencies are [BareScript](https://github.com/craigahobbs/bare-script#readme)
(its Schema Markdown, Markdown, and URL functions) and [PicoVox](https://github.com/craigahobbs/picovox#readme) (which
reads an album's notes and a song's description aloud). The application has no bundler and no framework - the browser
loads its ES modules as they are.


## Development

Plunk is developed using [javascript-build](https://github.com/craigahobbs/javascript-build#readme).

~~~
make commit
~~~

runs the unit tests, lint, the documentation build, and the 100% code coverage check, and assembles the application in
`build/app/`. To run the application:

~~~
make run
~~~
