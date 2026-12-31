The following is subject to change.  The goal is to put all user serviceable parts at the top. but details outside of that could change.

Use eslint and the configured `.eslintrc.json`.  The primary dev machine comes with v6.4.0, which is an older release.

For things it cannot handle at the moment:

- `@typedef` before the first use
- constructor

- static public classes
- static public fields (alphabetical, usually none)
- static public getters/setters (alphabetical)
- static public methods

- public fields (alphabetical, usually none)
- public getters/setters (alphabetical)
- public methods

- static private classes
- static private fields (alphabetical)
- static private getters/setters (alphabetical)
- static private methods

- private fields (alphabetical)
- private getters/setters (alphabetical)
- private methods

- nested testcases (*friends*)

## Libraries

Should go into the `NexusHoratio` namespace object with an object the same name as the library.

Each library should have a `version` number that is strictly increasing.  **NOT** SemVer!

Skeleton for *lib/foo.js*:
```javascript
// ==UserScript==
// ==UserLibrary==
// @name        NH_foo
// @description Foo library does Foo stuff.
// @version     N
// @license     GPL-3.0-or-later; https://www.gnu.org/licenses/gpl-3.0-standalone.html
// @homepageURL https://github.com/nexushoratio/userscripts
// @supportURL  https://github.com/nexushoratio/userscripts/issues
// @match       https://www.example.com/*
// ==/UserLibrary==
// ==/UserScript==

window.NexusHoratio ??= {};

/**
 * Foo library does Foo stuff.
 *
 * Depends on:
 * - {@link NexusHoratio.base}
 * @version N
 * @license [GPL-3.0-or-later]{@link https://www.gnu.org/licenses/gpl-3.0-standalone.html}
 * @namespace NexusHoratio.foo
 */
window.NexusHoratio.foo = (function foo() {
  'use strict';

  const version = N;

  // Note that *ver?* here is from {xunit,base}.version, NOT the @require URL.
  const NH = window.NexusHoratio.base.ensure([
    {name: 'xunit', minVersion: ver0},
    {name: 'base', minVersion: ver1},
  ]);

  // Optional module level logger.
  const logger = new NH.base.Logger('NHFoo);

  /**
   * Do something bar-like.
   *
   * @memberof NexusHoratio.foo
   */
  function bar() {
    if (!right) {
      NH.base.issues.post('Something was not right with bar', 'Details ...');
    }
  }

  return {
    version: version,
  };

}());
```
Some of the above is simply to keep eslint happy.

Libraries and apps should use *base.ensure()* to restrict the namespace and verify minimal versions are present.
```javascript
const NH = window.NexusHoratio.base.ensure([{name: 'xunit'}, {name: 'base'}]);
```

Libraries and apps should use *base.issues* to post bugs.  Apps should set a listener on *base.issues* to process those bugs (e.g., put them somewhere a user can easily get to them that is not just the console logs).
```javascript
NH.base.issues.post('Something bad', 'detail 1', 'detail 2');
```

## Applications

Use the `https://github.com/nexushoratio/userscripts` userscript namespace.

Use libraries as hosted on [Greasy Fork](https://greasyfork.org/en/users/1139937-mike-castle-nexus).  As of 2023-10-16, we now use the new format that embeds the Greasy Fork version (different from the library version), inside the URL.  See the strings `ABC` and `XYZ` in the skeleton.

Skeleton for *bar.user.js*:
```javascript
// ==UserScript==
// @name        Bar
// @namespace   https://github.com/nexushoratio/userscripts
// @match       https://www.example.com/*
// @noframes
// @version     X
// @author      Mike Castle
// @description Bar does that.
// @license     GPL-3.0-or-later; https://www.gnu.org/licenses/gpl-3.0-standalone.html
// @downloadURL https://github.com/nexushoratio/userscripts/raw/main/bar.user.js
// @supportURL  https://github.com/nexushoratio/userscripts/blob/main/bar.md
// @require     https://update.greasyfork.org/scripts/478188/ABC/NH_xunit.js
// @require     https://update.greasyfork.org/scripts/477290/XYZ/NH_base.js
// ==/UserScript==

(async () => {
  'use strict';

  // Note that *ver?* here is from {xunit,base}.version, NOT the @require URL.
  const NH = window.NexusHoratio.base.ensure([
    {name: 'xunit', minVersion: ver0},
    {name: 'base', minVersion: ver1},
  ]);

  function issueListener(...issues) {
    // Handle issues
  }

  NH.base.issues.listener(issueListener);

  NH.xunit.testing.run();

})();
```

## Developer environment

In a POSIX environment, set up the hooks after cloning:
```shell
git config core.hooksPath hooks
```

I am not wholly committed to the `npm` ecosystem.  If it cannot easily be installed on a Debian system using `apt install`, I will not use it.  Unfortunately, this can mean things like using older versions of tools like eslint as well as emacs plugins.

## Write tests

Most libraries, include *base* depend on *xunit*.

All tests should subclass `TestCase` and register itself with *testing.testCases*.

Assertions are being added to `TestCase` as needed.  Use https://docs.python.org/3/library/unittest.html for naming guidance.

All tests are ran in the browser, and applications should include the following line, which will run all tests registered in *testing.testCases*.
```javascript
  NH.xunit.testing.run();
```

Typically, a library or app will do something like the following to register tests:
```javascript
  /* eslint-disable no-magic-numbers */
  /* eslint-disable require-jsdoc */
  class FooTestCase extends NH.xunit.TestCase {
    ... do test stuff ...

    static { this.register(); }

  }
  /* eslint-enable */
```

> [!NOTE]
> Keep any *eslint-disable* directives used minimal and sorted.

The *NH.xunit.testing.run()* mentioned above will then execute the tests on page load, *iff* `NH.xunit.testing.enabled === true`;

Experience has shown that test logs can become interleaved with other messages, so the *run()* may want to be placed after the application has defined tests, but before it starts doing anything.

### Fun trick

If using [Violentmonkey](https://violentmonkey.github.io/) to develop:

Add the following the the userscript at the *end* of the UserScript directive:
```javascript
// DO NOT SUBMIT
// @require http://localhost:8000/lib/base.js?0
// @require http://localhost:8000/lib/foo.js?0
```

In one window:
```shell
python -m http.server -d src/userscripts/
```

In another:
```shell
inotifywait --quiet --monitor --event CLOSE_WRITE --format '%w%f' lib | while read filename; do sum=$(cksum $filename | awk '{print $1}'); sed -i "s+\(${filename}\)?.*+\1?${sum}+" linkedin-tool.user.js; done
```

As the libraries are updated, the extra `@require`statements will be updated which will force *VM* to reload them because the URLs have changed.  Two versions of the library will be loaded, but the second one will take precedence.  Not yet tested with other userscript managers.

Do **NOT** check in!

### Supporting a new page

Supporting a new page is not always easy.  Many pages load dynamically, which is why things like `Page`'s *readySelector* exists.  Learning what that selector should be can be challenging, and it will be discovered that, depending on what gets loaded onto the page, it may change from time to time.

One technique is to create *MutationObserver* that simply adds a counter to each element on the page as it arrives.  Elements that existed before the observe gets activated will have no counter.  Simply watching to see when the page settles down can provide a strong hint on when things are ready.

The `NH.spa.WatchPage` exists to do exactly that.

Note that sometimes, nodes get removed from a page moments after they get added.  Shipping your org chart FTW!

```javascript
spa.register(NH.spa.WatchPage);
```

Skeleton for a new `Page` class:
```javascript
  /**
   * Class for handling the Foo page.
   *
   * @todo [(#issue)](https://github.com/nexushoratio/userscripts/issues/issue)
   * Support **Foo** page
   *
   * @extends NexusHoratio.spa.Page
   */
  class Foo extends NH.spa.Page {

    /** @param {SPA} spa - SPA instance that manages this Page. */
    constructor(spa) {
      super({
        spa: spa,
        name: 'If Need to override',
        pathname: '/foo/',
        readySelector: '#last-element-loaded',
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.ONE_OR_TWO);

      // Register itself as an instance with a bunch of {@link Shortcut}s.
      this.addService(VMKeyboardService)
        .setShortName(this.name)
        .setNote('(WIP)')
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get primary() {
      return this.#primaryScroller;
    }

    nextItem = new NH.nav.Shortcut(
      'j',
      'Next item',
      () => {
        this.primary.next();
      }
    );

    prevItem = new NH.nav.Shortcut(
      'k',
      'Previous item',
      () => {
        this.primary.prev();
      }
    );

    firstItem = new NH.nav.Shortcut(
      '<',
      'Go to first item',
      () => {
        this.#lastScroller.first();
      }
    );

    lastItem = new NH.nav.Shortcut(
      '>',
      'Go to last item',
      () => {
        this.#lastScroller.last();
      }
    );

    focusBrowser = new NH.nav.Shortcut(
      'f',
      'Change browser focus to current item',
      () => {
        this.#lastScroller.focus();
      }
    );

    #lastScroller
    #primaryScroller

    #initScrollers = () => {
      this.initNavbarAndFriendsStyleService();
      this.#initPrimaryScroller();
    }

    #initPrimaryScroller = () => {
      const what = {
        name: `${this.name} primary`,
        containerItems: [
          {
            container: LinkedIn.selectorIsPrimaryContent,
            items: [
              // Dev
              ':scope > *',
            ].join(','),
          },
        ],
      };

      const how = {
        uidCallback: this.#uniquePrimaryIdentifier,
        classes: [
          LinkedIn.scrollerPrimaryClassName,
          this.scrollerClassName,
        ],
        snapToTop: false,
      };

      this.#primaryScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#primaryScroller);
      this.#primaryScroller.dispatcher
        .on('changed', this.#onPrimaryChanged)
        .on('out-of-range', this.#onPrimaryOutOfRange);

      this.#onPrimaryChanged();
    }

    #onPrimaryChanged = () => {
      this.#lastScroller = this.primary;
    }

    /**
     * @method
     * @implements {NexusHoratio.base.Dispatcher~Handler}
     * @param {string} type - Event type.
     * @param {NexusHoratio.nav.Scroller~Event} evt - Data sent along with
     * event.
     */
    #onPrimaryOutOfRange = (type, evt) => {
      if (evt.delta < 0) {
        this.spa.details.focusOnSidebar();
      } else {
        this.spa.details.focusOnAside();
      }
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniquePrimaryIdentifier = (scroller, element) => {
      const me = this.#uniquePrimaryIdentifier.name;
      this.logger.entered(me, element);

      let mode = '';
      let content = '';

      if (!content) {
        mode = 'default';
        content = scroller.defaultUid(element);
      }

      if (mode) {
        content = [mode, content].join('-');
      }

      this.logger.leaving(me, content);
      return content;
    }

  }
```
