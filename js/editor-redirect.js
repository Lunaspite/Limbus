// Compatibility route for older editor bookmarks.
(function () {
    const match = /[?&]idx=(\d+)(?:&|$)/.exec(window.location.search || '');
    window.location.replace('editor.html' + (match ? '?idx=' + match[1] : ''));
})();
