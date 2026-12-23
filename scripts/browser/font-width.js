// How much wider this computer's font is than the site's usual one: 1 when they match. CI has a wider font.
// 1323 is how wide the usual font sets this line at 100px.
export const fontWidth = async evaluate => Math.max(1, await evaluate("(() => { const pen = document.createElement('canvas').getContext('2d'); pen.font = '500 100px ' + getComputedStyle(document.body).fontFamily; return pen.measureText('Your position after fees & costs').width / 1323; })()"));
