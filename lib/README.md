# Libraries

This directory will contain libraries mostly useful in creating [userscripts](https://github.com/nexushoratio/userscripts/blob/main/README.md).

As with my scripts, the libraries can also be found on [Greasy Fork](https://greasyfork.org/en/users/1139937-mike-castle-nexus).

There is [documentation](https://nexushoratio.github.io/userscripts/user/NexusHoratio.html) and a [style guide](https://github.com/nexushoratio/userscripts/blob/main/STYLE-GUIDE.md).

In general, each library will be in the `NexusHoratio` global name space with each library in a property named after the library.  That is, functions from [base.js](base.js) will accessible via `NexusHoratio.base`.

The function `NexusHoratio.base.ensure()` can be used to make sure appropriate library dependency criteria is met.  Each library should have calls to *ensure()* to express their dependencies.  Applications should then use the `// @require` directives as expressed on *Greasy Fork*.

## The libraries
* [xunit](https://nexushoratio.github.io/userscripts/user/NexusHoratio.xunit.html) - Pure [JavaScript](https://developer.mozilla.org/en-US/docs/Web/JavaScript) [xUnit](https://en.wikipedia.org/wiki/XUnit) style test framework.
* [base](https://nexushoratio.github.io/userscripts/user/NexusHoratio.base.html) - Pure [JavaScript](https://developer.mozilla.org/en-US/docs/Web/JavaScript) stuff.  Nothing here should be [WEB API](https://developer.mozilla.org/en-US/docs/Web/API) aware, except `Logger`'s use of `console` and `uuId`'s use of `crypto`.
* [userscript](https://nexushoratio.github.io/userscripts/user/NexusHoratio.userscript.html) - Wrappers for dealing with variations in userscript managers.
* [web](https://nexushoratio.github.io/userscripts/user/NexusHoratio.web.html) - Common patterns for working with the [WEB API](https://developer.mozilla.org/en-US/docs/Web/API).
* [widget](https://nexushoratio.github.io/userscripts/user/NexusHoratio.widget.html) - Widgets for user interactions.
* [spa](https://nexushoratio.github.io/userscripts/user/NexusHoratio.spa.html) - Support for Single-Page Applications (SPA).
* [nav](https://nexushoratio.github.io/userscripts/user/NexusHoratio.nav.html) - Support for adding navigation to existing web content.

## Test matrix
|               | FF (Release) | FF (Debian ESR 153) |
|---------------|:------------:|:-------------------:|
| Violentmonkey |      Yes     |         Yes         |
| Greasemonkey  |      Yes     |         Yes         |
| FireMonkey    |      Yes     |         Yes         |
| ScriptCat     |      Yes     |         Yes         |
| Tampermonkey  |      Yes     |         Yes         |

Mobile is unlikely to be supported anytime soon as this is mostly about adding hotkey support.
