// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {
    albumArtwork, artworkCard, artworkElements, artworkImage, artworkSVG, colorCSS, songArtwork, textLines
} from '../static/app/artwork.js';
import {testAlbum, testArtwork, testSong} from './util.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';
import {validateArtwork} from 'picosong/lib/model.js';


test('albumArtwork', () => {
    // An album's artwork is its own
    const artwork = testArtwork();
    assert.equal(albumArtwork({...testAlbum('Album'), artwork}), artwork);

    // An album that has none has a record on a sleeve - its colors are from the album's title
    const record = albumArtwork(testAlbum('Album'));
    assert.deepEqual(validateArtwork(record), []);
    assert.equal(record.shapes.length, 7);
    assert.deepEqual(record.shapes[0], {'circle': {'color': {'red': 23, 'green': 25, 'blue': 30}, 'x': 50, 'y': 50, 'radius': 40}});
    assert.deepEqual(albumArtwork(testAlbum('Album')), record);
    const titles = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    const backgrounds = new Set(titles.map((title) => JSON.stringify(albumArtwork(testAlbum(title)).background)));
    assert.equal(backgrounds.size, 6);
});


test('songArtwork', () => {
    // A song's artwork is its own, or its album's
    const artwork = testArtwork();
    const album = testAlbum('Album', 'One');
    assert.equal(songArtwork({...testSong('One'), artwork}, album), artwork);
    assert.deepEqual(songArtwork(album.songs[0], album), albumArtwork(album));
    assert.equal(songArtwork(album.songs[0], {...album, artwork}), artwork);
});


test('artworkElements', () => {
    assert.deepEqual(artworkElements(testArtwork(), 'artwork'), {
        'svg': 'svg',
        'attr': {'viewBox': '0 0 100 100', 'role': 'img', 'aria-label': 'Artwork', 'class': 'artwork'},
        'elem': [
            {'svg': 'rect', 'attr': {'x': '0', 'y': '0', 'width': '100', 'height': '100', 'fill': '#102040'}},
            {'svg': 'circle', 'attr': {'fill': '#ffcc00', 'fill-opacity': '1', 'cx': '50', 'cy': '40', 'r': '20'}},
            {'svg': 'rect', 'attr': {'fill': '#204060', 'fill-opacity': '0.5', 'x': '0', 'y': '60', 'width': '100', 'height': '40'}},
            {'svg': 'line', 'attr': {
                'x1': '0', 'y1': '60', 'x2': '100', 'y2': '60', 'stroke': '#ffffff', 'stroke-width': '2', 'stroke-linecap': 'round',
                'stroke-opacity': '1'
            }},
            {'svg': 'polygon', 'attr': {'fill': '#806040', 'fill-opacity': '1', 'points': '10 90 30 50 50 90'}}
        ]
    });
    assert.equal(artworkElements(testArtwork()).attr.class, null);
});


test('artworkSVG', () => {
    assert.equal(
        artworkSVG({'background': {'red': 0, 'green': 0, 'blue': 0}, 'shapes': [
            {'circle': {'color': {'red': 255, 'green': 255, 'blue': 255}, 'x': 50, 'y': 50, 'radius': 10}}
        ]}),
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="512" height="512">' +
            '<rect x="0" y="0" width="100" height="100" fill="#000000"/>' +
            '<circle fill="#ffffff" fill-opacity="1" cx="50" cy="50" r="10"/></svg>'
    );
});


test('artworkImage', async () => {
    // A mock window - an image loads (or doesn't), and a canvas draws it
    const mockWindow = (canLoad, hasContext) => {
        const calls = [];
        const window = {
            calls,
            'Image': class {
                // eslint-disable-next-line accessor-pairs
                set src(value) {
                    calls.push(['src', value.slice(0, 60)]);
                    queueMicrotask(() => (canLoad ? this.onload() : this.onerror()));
                }
            },
            'document': {
                'createElement': (tagName) => ({
                    tagName,
                    'getContext': (type) => (
                        hasContext ? {'drawImage': (image, ...args) => calls.push(['drawImage', type, ...args])} : null
                    ),
                    toDataURL(type) {
                        calls.push(['toDataURL', this.width, this.height, type]);
                        return 'data:image/png;base64,AAAA';
                    }
                })
            }
        };
        return window;
    };

    // The artwork's image is a PNG
    const window = mockWindow(true, true);
    assert.equal(await artworkImage(window, testArtwork()), 'data:image/png;base64,AAAA');
    assert.deepEqual(window.calls, [
        ['src', 'data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A'],
        ['drawImage', '2d', 0, 0, 512, 512],
        ['toDataURL', 512, 512, 'image/png']
    ]);

    // The image can't be made
    assert.equal(await artworkImage(mockWindow(false, true), testArtwork()), null);
    assert.equal(await artworkImage(mockWindow(true, false), testArtwork()), null);
});


test('colorCSS', () => {
    assert.equal(colorCSS({'red': 30, 'green': 144, 'blue': 255}), '#1e90ff');
    assert.equal(colorCSS({'red': 0, 'green': 5, 'blue': 255}), '#0005ff');
});


// A mock canvas context - each character of its text is "charWidth" pixels wide, and what it draws is recorded
function mockContext(charWidth = 10) {
    const calls = [];
    const context = {
        calls,
        'measureText': (text) => ({'width': text.length * charWidth}),
        'fillRect': (...args) => calls.push(['fillRect', context.fillStyle, ...args]),
        'drawImage': (image, ...args) => calls.push(['drawImage', ...args]),
        'fillText': (text, left, top) => {
            calls.push(['fillText', context.font.split(' -apple-system')[0], context.fillStyle, text, left, top]);
        }
    };
    return context;
}


test('artworkCard', async () => {
    // A share's card - the artwork, its title (two lines, at most, of 26 characters), its subtitle, and Plunk's name
    const context = mockContext(20);
    const window = {
        'Image': class {
            // eslint-disable-next-line accessor-pairs
            set src(value) {
                queueMicrotask(() => this.onload(value));
            }
        },
        'document': {
            'createElement': () => ({
                'getContext': () => context,
                toDataURL() {
                    context.calls.push(['toDataURL', this.width, this.height]);
                    return 'data:image/png;base64,AAAA';
                }
            })
        }
    };
    const card = await artworkCard(window, testArtwork(), 'A Title Long Enough To Wrap Onto Two Lines', 'The Album');
    assert.equal(card, 'data:image/png;base64,AAAA');
    assert.deepEqual(context.calls, [
        ['fillRect', '#141518', 0, 0, 900, 300],
        ['drawImage', 0, 0, 300, 300],
        ['fillText', '600 46px', '#f2f3f5', 'A Title Long Enough To', 340, 40],
        ['fillText', '600 46px', '#f2f3f5', 'Wrap Onto Two Lines', 340, 96],
        ['fillText', '34px', '#aab0bb', 'The Album', 340, 160],
        ['fillText', '600 30px', '#4da3ff', 'Plunk', 340, 230],
        ['toDataURL', 900, 300]
    ]);

    // A title of a line
    context.calls.length = 0;
    await artworkCard(window, testArtwork(), 'Short', 'The Album');
    assert.deepEqual(context.calls.filter(([name]) => name === 'fillText').map((call) => call.slice(3)), [
        ['Short', 340, 40], ['The Album', 340, 104], ['Plunk', 340, 230]
    ]);
});


test('textLines', () => {
    // Words wrap to lines that fit - each character is 10 pixels wide
    const context = mockContext();
    assert.deepEqual(textLines(context, 'One two three four', 100, 3), ['One two', 'three four']);
    assert.deepEqual(textLines(context, '  Spaced   out  ', 100, 2), ['Spaced out']);
    assert.deepEqual(textLines(context, '', 100, 2), ['']);

    // The lines that don't fit are the last line's, which ends with an ellipsis
    assert.deepEqual(textLines(context, 'One two three four five six', 100, 2), ['One two', 'three fou\u2026']);
    assert.deepEqual(textLines(context, 'One two three four', 80, 1), ['One two\u2026']);

    // A word too long for a line is cut, with an ellipsis - and so is a line too narrow for a character
    assert.deepEqual(textLines(context, 'Supercalifragilistic', 100, 2), ['Supercali\u2026']);
    assert.deepEqual(textLines(context, 'Word', 5, 1), ['\u2026']);
});
