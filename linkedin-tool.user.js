// ==UserScript==
// @name        LinkedIn Tool
// @namespace   dalgoda@gmail.com
// @match       https://www.linkedin.com/*
// @inject-into page
// @noframes
// @version     193
// @author      Mike Castle
// @description Minor enhancements to LinkedIn. Mostly just hotkeys.
// @license     GPL-3.0-or-later; https://www.gnu.org/licenses/gpl-3.0-standalone.html
// @downloadURL https://github.com/nexushoratio/userscripts/raw/main/linkedin-tool.user.js
// @supportURL  https://github.com/nexushoratio/userscripts/blob/main/linkedin-tool.md
// @require     https://cdn.jsdelivr.net/npm/@violentmonkey/shortcut@1
// @require     https://cdn.jsdelivr.net/npm/commonmark@0.31.2
// @require     https://update.greasyfork.org/scripts/478188/1884975/NH_xunit.js
// @require     https://update.greasyfork.org/scripts/477290/2008349/NH_base.js
// @require     https://update.greasyfork.org/scripts/478349/1995259/NH_userscript.js
// @require     https://update.greasyfork.org/scripts/478440/1978810/NH_web.js
// @require     https://update.greasyfork.org/scripts/478676/2012172/NH_widget.js
// @require     https://update.greasyfork.org/scripts/570146/1900843/NH_spa.js
// @require     https://update.greasyfork.org/scripts/597326/2044719/NH_nav.js
// @resource    license https://www.gnu.org/licenses/gpl-3.0-standalone.html
// @grant       GM.addValueChangeListener
// @grant       GM.removeValueChangeListener
// @grant       GM.getValue
// @grant       GM.setValue
// @grant       GM.getResourceText
// @grant       GM.getResourceUrl
// @grant       window.onurlchange
// ==/UserScript==

/**
 * @file LinkedIn Tool
 * @module linkedin-tool
 * @version 193
 * @license [GPL-3.0-or-later]{@link https://www.gnu.org/licenses/gpl-3.0-standalone.html}
 */

/* global VM, commonmark */

// eslint-disable-next-line max-lines-per-function
(async () => {
  'use strict';

  const NH = window.NexusHoratio.base.ensure([
    {name: 'xunit', minVersion: 63},
    {name: 'base', minVersion: 79},
    {name: 'userscript', minVersion: 21},
    {name: 'web', minVersion: 20},
    {name: 'widget', minVersion: 56},
    {name: 'spa', minVersion: 15},
    {name: 'nav', minVersion: 15},
  ]);

  const APP_LONG = GM.info.script.name;
  const CKEY = 'componentkey';
  const COHORTS = 'cohorts';
  const OPTIONS = 'Options';
  const APP_SHORT = APP_LONG.split(' ')
    .at(NH.base.LAST_ITEM);

  /**
   * Save options to storage.
   *
   * @memberof module:linkedin-tool~
   * @param {object} options - Options key/value pairs.
   */
  function saveOptions(options) {
    NH.userscript.setValue(OPTIONS, options);
  }

  /**
   * @todo [(#488)](https://github.com/nexushoratio/userscripts/issues/488)
   * Get rid of this nasty hack.
   *
   * @memberof module:linkedin-tool~
   * @param {string} s - HTML to make trusted.
   * @returns {TrustedHTML} The passed through HTML.
   */
  function badPolicy(s) {
    const policy = trustedTypes.createPolicy(
      'goog#html', {createHTML: x => x}
    );
    return s ? policy.createHTML(s) : s;
  }

  /**
   * Load options from storage.
   *
   * Saved options will be augmented by any new defaults and resaved.
   *
   * @todo Over engineer this into having a schema that could be used for
   * building an edit widget.
   *
   * @memberof module:linkedin-tool~
   * @returns {object} Options key/value pairs.
   */
  async function loadOptions() {
    const defaultOptions = {
      enableDevMode: false,
      enableAlertOldNews: false,
      enableAlertUnsupportedPages: false,
      enableAlertUnknownProfileSections: false,
      enableWatchPage: false,
      fakeErrorRate: 0.8,
      latestNewsRead: '',
    };
    const savedOptions = await NH.userscript.getValue(OPTIONS, {});
    const options = {
      ...defaultOptions,
      ...savedOptions,
    };
    saveOptions(options);
    return options;
  }

  const litOptions = await loadOptions();

  // eslint-disable-next-line require-atomic-updates
  NH.xunit.testing.enabled = litOptions.enableDevMode;

  // Inject some test errors
  if (litOptions.enableDevMode && Math.random() < litOptions.fakeErrorRate) {
    NH.base.issues.post('This is a dummy test issue.',
      'It was added because enableDevMode is true and' +
                        ` the fakeErrorRate is ${litOptions.fakeErrorRate}.`);
    NH.base.issues.post('This is a second issue.',
      'We just want to make sure things count properly.');
  }

  await NH.userscript.setAutoManageLoggerConfigs(true);

  /**
   * @todo [(#145)](https://github.com/nexushoratio/userscripts/issues/145)
   * The if test is just here while developing.
   */
  if (!litOptions.enableDevMode) {
    NH.base.Logger.config('Default').enabled = true;
  }

  const issuesForLinkedIn = new NH.base.MessageQueue();

  /**
   * @memberof module:linkedin-tool~
   * @param {...object} items - Posted issues.
   */
  function issueListener(...issues) {
    issuesForLinkedIn.post(...issues);
  }

  NH.base.issues.listen(issueListener);

  const log = new NH.base.Logger('Default');

  /** A fluent wrapper around `document.createElement()` .*/
  class F {

    /**
     * @param {string} localName - The type of element to be created.
     */
    constructor(localName) {
      this.#localName = localName;
    }

    /**
     * A builder for {@link module:linkedin-tool~F F}.
     *
     * @param {string} localName - The type of element to be created.
     * @returns {module:linkedin-tool~F}.
     */
    static b(localName) {
      return new F(localName);
    }

    /**
     * Wraps `Element.append()`.
     *
     * @param {...(module:linkedin-tool~F|external:Element|string)} tokens -
     * Items to append to the element.
     * @returns {module:linkedin-tool~F} This instance, for chaining.
     */
    append(...items) {
      this.#appended.push(...items);
      return this;
    }

    /**
     * Wraps `Element.setAttribute()`.
     *
     * @param {string} qualifiedName - The qualified name of the attribute.
     * @param {string} value - The value to assign to the attribute.
     * @returns {module:linkedin-tool~F} This instance, for chaining.
     */
    attrSet(qualifiedName, value) {
      this.#attributes.push([qualifiedName, value]);
      return this;
    }

    /**
     * Wraps `Element.classList.add()`.
     *
     * @param {...string} tokens - Tokens to add to the classList.
     * @returns {module:linkedin-tool~F} This instance, for chaining.
     */
    classAdd(...tokens) {
      this.#classList.push(...tokens);
      return this;
    }

    /**
     * @returns {external:Element} - A new element.
     */
    build() {
      const el = document.createElement(this.#localName);
      if (this.#classList.length) {
        el.classList.add(...this.#classList);
      }
      for (const [attr, value] of this.#attributes) {
        el.setAttribute(attr, value);
      }
      for (const item of this.#appended) {
        const resolved = item instanceof F
          ? item.build()
          : item;
        el.append(resolved);
      }
      return el;
    }

    #appended = [];
    #attributes = [];
    #classList = [];
    #localName

  }

  /**
   * Encapsulate a GitHub (or similar) issue.
   *
   * @todo [(#468)](https://github.com/nexushoratio/userscripts/issues/468)
   * Migrating to `lit/base`.
   */
  class GitHubIssue {

    /**
     * @param {string} issueId - Issue identifier, usually a GitHub number.
     * @param {string} title - The GitHub issue title.
     * @param {string} date - A Date parsable string of the last time the
     * issue was verified opened
     */
    constructor(issueId, title, date) {
      this.#issueId = issueId;
      this.#title = title;
      this.#date = new Date(date);
    }

    /** @type {Date} */
    get date() {
      return this.#date;
    }

    /** @type {string} */
    get issueId() {
      return this.#issueId;
    }

    /** @type {string} */
    get title() {
      return this.#title;
    }

    /** @returns {string} A string representing this object. */
    toString() {
      return `${this.issueId}: ${this.title}`;
    }

    #date
    #issueId
    #title

  }

  /**
   * @memberof module:linkedin-tool~
   * @param {string} issueId - Issue identifier, usually a GitHub number.
   * @param {string} title - The GitHub issue title.
   * @param {string} date - A Date parsable string of the last time the
   * issue was verified opened.
   * @returns {GitHubIssue} New object.
   */
  function ish(issueId, title, date) {
    return new GitHubIssue(issueId, title, date);
  }

  const globalIssues = [
    ish('', 'Minor internal improvements', '9999'),
    ish('167', 'Refactor into libraries', '2026-12-25'),
    ish(
      '295',
      'Navigating from *Style-2* page to *Style-1* page breaks LIT',
      '2026-12-06'
    ),
    ish('303', 'Keys are captured while editing text', '2026-12-21'),
    ish('360', 'Support **Search Results All** page', '2026-12-03'),
    ish('386', 'Support **Games** pages', '2026-12-29'),
    ish(
      '396',
      '**Profile**: *Suggested for You* scroller is failing',
      '2026-12-03'
    ),
    ish('408', 'Support **Connections** pages', '2026-12-08'),
    ish('418', 'Support **Manage Event** pages', '2026-12-18'),
    ish('422', 'Support **Jobs Search Results** page', '2026-12-20'),
    ish(
      '313',
      'Consistent way to navigate to filters / tablists',
      '2026-12-22'
    ),
    ish('425', 'Make more use of `LinkedIn` selectors', '2026-10-25'),
    ish('428', 'Support **Profile Viewers** page', '2026-12-25'),
    ish('436', 'Many icons have changed names', '2026-10-29'),
    ish('437', 'Support **Recruiter Views** page', '2026-12-30'),
    ish(
      '438',
      'Support **Profile key skill suggestions** page',
      '2026-12-29'
    ),
    ish('439', 'Support **Explorer Career Insights** page', '2026-12-28'),
    ish('440', 'Support **Resumes and application data** page', '2026-12-27'),
    ish('443', 'Support **Manage events** page', '2027-01-01'),
    ish('446', 'Support **Creator Dashboard: Content** page', '2026-12-05'),
    ish('447', 'Support **Creator: Monetization** page', '2026-12-05'),
    ish('448', 'Support **Analytics: Audience** page', '2026-12-08'),
    ish(
      '449',
      '`LinkedIn.CONSTANTS`: Fix up and migrate users',
      '2026-11-08'
    ),
    ish(
      '456',
      'Most userscript managers do not work out of the box',
      '2026-12-12'
    ),
    ish(
      '452',
      '**Profile**: Try out the `click`/`clicked` scroller events',
      '2026-12-12'
    ),
    ish('460', 'Support **Events Admin** page', '2026-12-18'),
    ish('459', '**Events**: Unable to navigate to *Show all*', '2026-11-19'),
    ish('461', 'Support **All events** page', '2026-12-19'),
    ish('468', 'Break up into smaller pieces', '2026-12-24'),
    ish('262', 'Support **Content analytics** Page', '2026-11-26'),
    ish('464', '`Scroller`: Move selectors into `#containers`', '2026-11-27'),
    ish('473', 'Some global navigation is not working', '2026-12-06'),
    ish('474', '**Events**: Secondary scroller it not working', '2026-12-10'),
    ish('476', '**Manage Events** is now Style-2', '2026-12-11'),
    ish('477', '**Event View** is now Style-2', '2026-12-11'),
    ish(
      '478',
      '**Events**: Unable to navigate through *Your events*',
      '2026-12-11'
    ),
    ish('479', '**Jobs View**: page ready selector is stale', '2026-12-13'),
    ish(
      '471',
      '`navbarAndFriends`: Make work with Style-2 pages',
      '2026-12-13'
    ),
    ish('261', 'Support **Follow Page** Page', '2026-12-15'),
    ish(
      '475',
      '`Scroller`: sometimes "works" without being activated',
      '2026-12-15'
    ),
    ish('314', '`Shortcut`: Make "trusted"', '2026-12-19'),
    ish('315', '`Shortcut`: Factor out of LIT', '2026-12-21'),
    ish('263', 'Support **Post View** Page', '2026-12-22'),
    ish('264', 'Support **Saved Posts and Articles** Page', '2026-12-26'),
    ish('481', 'Rename related scrollers for consistency', '2026-12-30'),
    ish(
      '487',
      '`Scroller`: Find better solution `watchForClicks` and' +
        ' nested scrollers',
      '2026-12-30'
    ),
    ish(
      '485',
      'Make badges less dependent on browser configuration',
      '2026-12-30'
    ),
    ish(
      '483',
      'Update all `Scroller~uidCallback` to include a *mode*',
      '2026-12-31'
    ),
    ish('488', 'Retire `badPolicy()`', '2027-01-01'),
  ];

  const globalNewsContent = [
    {
      date: '2027-01-01',
      issues: ['456', '488'],
      subject: 'Update `@todo`',
    },
    {
      date: '2027-01-01',
      issues: ['456'],
      subject: 'Update `@inject-into` to use `page`',
    },
    {
      date: '2027-01-01',
      issues: ['483'],
      subject: 'Migrate `SuggestionsForYouFollowPage` to include a *mode*' +
        ' in UIDs',
    },
    {
      date: '2027-01-01',
      issues: ['483'],
      subject: 'Reorder lines simply for consistency',
    },
    {
      date: '2027-01-01',
      issues: ['481'],
      subject: 'Migrate names from `comment` to `secondary` in `Feed`',
    },
    {
      date: '2027-01-01',
      issues: ['264'],
      subject: 'Support Style-1.5 in `navbarAndFriendsElementsProcessor()`',
    },
    {
      date: '2027-01-01',
      issues: [''],
      subject: 'JSDoc: Add some `@memberof`s',
    },
    {
      date: '2026-12-31',
      issues: ['483'],
      subject: 'Migrate `ManageEvents` to include a *mode* in UIDs',
    },
    {
      date: '2026-12-31',
      issues: ['481'],
      subject: 'Migrate names from `post` to `primary` in `Feed`',
    },
    {
      date: '2026-12-31',
      issues: ['264'],
      subject: 'Implement primary scroller',
    },
    {
      date: '2026-12-31',
      issues: ['468'],
      subject: 'Initial work on factoring app specific code',
    },
    {
      date: '2026-12-30',
      issues: ['481'],
      subject: 'Normalize descriptions for **Feed** shortcuts',
    },
    {
      date: '2026-12-30',
      issues: ['477', '487'],
      subject: 'Disable `watchForClicks` on the primary scroller',
    },
    {
      date: '2026-12-30',
      issues: ['315'],
      subject: 'Replace all uses of `Shortcut` with `NH.nav.Shortcut`',
    },
    {
      date: '2026-12-30',
      issues: ['485'],
      subject: 'Ignore a couple of more properties when comparing styles',
    },
    {
      date: '2026-12-30',
      issues: ['264'],
      subject: 'Introduce Style-1.5 selectors',
    },
    {
      date: '2026-12-28',
      issues: ['477'],
      subject: 'Migrate to `openCommonMenu()` (this *almost* works all' +
        ' of the time)',
    },
    {
      date: '2026-12-28',
      issues: ['315'],
      subject: 'Change tests from using `Shortcut` to `NH.nav.Shortcut`',
    },
    {
      date: '2026-12-28',
      issues: ['315'],
      subject: 'JSDoc: Minor tweak for format',
    },
    {
      date: '2026-12-28',
      issues: ['425'],
      subject: 'Update opinion on `navbarAndFriends*` and Style-2 pages',
    },
    {
      date: '2026-12-26',
      issues: ['436'],
      subject: 'Retire old selectors',
    },
    {
      date: '2026-12-26',
      issues: ['264'],
      subject: 'Initial support for **Saved Posts and Articles**',
    },
    {
      date: '2026-12-26',
      issues: ['263'],
      subject: 'Remove unnecessary call to `.setShortName()`',
    },
    {
      date: '2026-12-26',
      issues: ['456'],
      subject: 'Revert "Update `@inject-into` to use `page`."',
    },
    {
      date: '2026-12-26',
      issues: ['456'],
      subject: 'Use `getResourceUrl()` as a fallback for `getResourceText()`',
    },
    {
      date: '2026-12-26',
      issues: ['477'],
      subject: 'Retire support for <kbd><kbd>A</kbd></kbd>ttend and' +
        ' <kbd><kbd>S</kbd></kbd>hare',
    },
    {
      date: '2026-12-26',
      issues: ['315'],
      subject: 'JSDoc: Update references to refactored variant',
    },
    {
      date: '2026-12-25',
      issues: ['477'],
      subject: 'Update the selector for loading more comments',
    },
    {
      date: '2026-12-25',
      issues: ['477'],
      subject: 'Factor out a selector for reuse',
    },
    {
      date: '2026-12-25',
      issues: ['456'],
      subject: 'Update `@inject-into` to use `page`',
    },
    {
      date: '2026-12-25',
      issues: ['456'],
      subject: 'Move where the license is wrapped in a Promise',
    },
    {
      date: '2026-12-25',
      issues: ['315'],
      subject: 'Replace implementation with an alias to the refactored' +
        ' variant',
    },
    {
      date: '2026-12-25',
      issues: ['263'],
      subject: 'Mark as complete',
    },
    {
      date: '2026-12-24',
      issues: ['456'],
      subject: 'Always make `GM.getResourceText()` a `Promise`',
    },
    {
      date: '2026-12-24',
      issues: ['263'],
      subject: 'Implement the primary scroller',
    },
    {
      date: '2026-12-24',
      issues: ['263'],
      subject: 'Also support `/posts/` URLs' +
        ' (as seen from *Copy link to post*)',
    },
    {
      date: '2026-12-24',
      issues: ['477'],
      subject: 'Support the message post',
    },
    {
      date: '2026-12-24',
      issues: ['315'],
      subject: 'Update to latest `lib/nav` to grab the `Shortcut` refactor',
    },
    {
      date: '2026-12-22',
      issues: ['263'],
      subject: 'Initial support for **Post View**',
    },
    {
      date: '2026-12-22',
      issues: ['263'],
      subject: 'Match the new **Feed** URL more precisely',
    },
    {
      date: '2026-12-22',
      issues: ['475'],
      subject: 'Update to latest `lib/nav` to grab recent `Scroller`' +
        ' improvements',
    },
    {
      date: '2026-12-22',
      issues: ['477'],
      subject: 'Support the *Speakers* section',
    },
    {
      date: '2026-12-22',
      issues: ['456'],
      subject: 'Load the GPL as a userscript resource rather than lazily',
    },
    {
      date: '2026-12-21',
      issues: ['315'],
      subject: 'Copy `Shortcut` to `lib/nav`',
    },
    {
      date: '2026-12-21',
      issues: ['456'],
      subject: 'Wrap table rows with `badPolicy()` (for now)',
    },
    {
      date: '2026-12-21',
      issues: ['477'],
      subject: 'Support the *About this event* card',
    },
    {
      date: '2026-12-21',
      issues: ['261'],
      subject: 'Mark as complete',
    },
    {
      date: '2026-12-19',
      issues: ['475'],
      subject: 'Update to latest `lib/nav` to grab validation enhancement',
    },
    {
      date: '2026-12-19',
      issues: ['477'],
      subject: 'Retire old `uidCallback`s as they will be rebuilt',
    },
    {
      date: '2026-12-19',
      issues: ['477'],
      subject: 'Update `#uniqueEntriesIdTopcard` to match more variations',
    },
    {
      date: '2026-12-19',
      issues: ['261'],
      subject: 'Implement the secondary scroller',
    },
    {
      date: '2026-12-19',
      issues: ['314'],
      subject: 'Rewrite `Shortcut` to not subclass `Function`',
    },
    {
      date: '2026-12-18',
      issues: ['471'],
      subject: 'Retire now unused `elementsHeightProcessor()`',
    },
    {
      date: '2026-12-17',
      issues: ['477'],
      subject: 'Include how the scroller UID was determined into the result',
    },
    {
      date: '2026-12-17',
      issues: [''],
      subject: 'Remove logging from most of the `#on.*Changed` handlers',
    },
    {
      date: '2026-12-17',
      issues: ['261'],
      subject: 'Implement the primary scroller',
    },
    {
      date: '2026-12-16',
      issues: ['456'],
      subject: 'JSDoc: Fix up types',
    },
    {
      date: '2026-12-15',
      issues: ['261'],
      subject: 'Initial support for **Follow Page**',
    },
    {
      date: '2026-12-15',
      issues: ['262'],
      subject: 'Spell out *Previous*',
    },
    {
      date: '2026-12-15',
      issues: ['475'],
      subject: 'Update to latest `lib/nav` to grab validation refactor',
    },
    {
      date: '2026-12-15',
      issues: ['471'],
      subject: 'Migrate **Profile** to using `navbarAndFriends*`',
    },
    {
      date: '2026-12-15',
      issues: ['471'],
      subject: 'Migrate **JobView** to using `navbarAndFriends*`',
    },
    {
      date: '2026-12-15',
      issues: ['471'],
      subject: 'Include dropdown toolbars in the computation',
    },
    {
      date: '2026-12-15',
      issues: ['436'],
      subject: 'Retire old portion of the **Profile** `readySelector`',
    },
    {
      date: '2026-12-15',
      issues: ['456'],
      subject: 'Create a nasty work around for using strings as HTML',
    },
    {
      date: '2026-12-15',
      issues: ['477'],
      subject: 'Update `... more` selector',
    },
    {
      date: '2026-12-14',
      issues: ['471'],
      subject: 'Migrate most `StyleService` users to `navbarAndFriends*`',
    },
    {
      date: '2026-12-14',
      issues: [''],
      subject: 'Rename a couple of page classes for consistency',
    },
    {
      date: '2026-12-14',
      issues: ['262'],
      subject: 'Mark support as complete',
    },
    {
      date: '2026-12-14',
      issues: ['456'],
      subject: 'Migrate the info header from strings to the new fluent API',
    },
    {
      date: '2026-12-14',
      issues: ['456'],
      subject: 'Create a simple fluent API for wrapping `createElement()`',
    },
    {
      date: '2026-12-13',
      issues: ['479'],
      subject: 'Update **Jobs View** unique `pageReadySelector`',
    },
    {
      date: '2026-12-13',
      issues: [''],
      subject: 'Migrate all `#resetScroller()` methods to use optional' +
        ' chaining',
    },
    {
      date: '2026-12-12',
      issues: ['471'],
      subject: 'Make `navbarAndFriends*` work with Style-2 pages',
    },
    {
      date: '2026-12-12',
      issues: ['425'],
      subject: 'Migrate remaining page-aware scrollers to' +
        ' `selectorIsPrimaryNav`',
    },
    {
      date: '2026-12-12',
      issues: ['477'],
      subject: 'Update handling of the top card section',
    },
    {
      date: '2026-12-11',
      issues: ['478'],
      subject: 'Update selector for *Your events*',
    },
    {
      date: '2026-12-11',
      issues: ['459'],
      subject: 'Retire old selector',
    },
    {
      date: '2026-12-11',
      issues: ['474'],
      subject: 'Revert "Rollback recent update of `lib/nav`."',
    },
    {
      date: '2026-12-11',
      issues: ['474'],
      subject: 'Enable `autoActivate` for the secondary `Scroller`',
    },
    {
      date: '2026-12-11',
      issues: ['477'],
      subject: 'Update the primary scroller',
    },
    {
      date: '2026-12-11',
      issues: ['477'],
      subject: 'Mark **Single Event** as a Style-2 page',
    },
    {
      date: '2026-12-11',
      issues: ['477'],
      subject: 'Rename page to **Single Event**',
    },
    {
      date: '2026-12-11',
      issues: ['477'],
      subject: 'Introduce Style-2.2 selectors for content and aside',
    },
    {
      date: '2026-12-11',
      issues: ['476'],
      subject: 'Migrate **Manage Events** to Style-2',
    },
    {
      date: '2026-12-10',
      issues: ['474', '464'],
      subject: 'Rollback recent update of `lib/nav`',
    },
    {
      date: '2026-12-09',
      issues: ['425'],
      subject: 'Migrate **Feed**\'s primary scroller to' +
        ' `selectorIsPrimaryContent`',
    },
    {
      date: '2026-12-09',
      issues: ['262'],
      subject: 'Implement per-section selectors',
    },
    {
      date: '2026-12-09',
      issues: ['262'],
      subject: 'Actually call `last()` instead of `next()`',
    },
    {
      date: '2026-12-09',
      issues: ['262'],
      subject: 'Mix in certain `div`s with `id`s',
    },
    {
      date: '2026-12-08',
      issues: ['449'],
      subject: 'Remove unnecessary space from `.join(\', \')` in selectors',
    },
    {
      date: '2026-12-08',
      issues: ['449'],
      subject: 'Retire the now unused `primaryNavSelector`',
    },
    {
      date: '2026-12-08',
      issues: ['262'],
      subject: 'Allow `h1` as a UID source',
    },
    {
      date: '2026-12-07',
      issues: ['449'],
      subject: 'Migrate all from `primaryNavSelector` to' +
        ' `selectorIsPrimaryNav`',
    },
    {
      date: '2026-12-07',
      issues: ['262'],
      subject: 'Implement a basic secondary scroller',
    },
    {
      date: '2026-12-05',
      issues: ['473'],
      subject: 'Update how to find the *Message* target on the navbar',
    },
    {
      date: '2026-12-05',
      issues: ['449'],
      subject: 'Create the `:is(...)` variant for the common navigation bar',
    },
    {
      date: '2026-12-05',
      issues: ['449'],
      subject: 'Retire the now unused `pageReadySelector`',
    },
    {
      date: '2026-12-04',
      issues: ['262'],
      subject: 'Work around issue caused by *highcharts*',
    },
    {
      date: '2026-12-04',
      issues: ['449'],
      subject: 'Migrate all from `pageReadySelector` to' +
        ' `selectorIsPageReady`',
    },
    {
      date: '2026-12-04',
      issues: ['449'],
      subject: 'Retire now unused `menuSelectorArray`',
    },
    {
      date: '2026-12-04',
      issues: ['464'],
      subject: 'Update to latest `lib/nav` to pick up implementation' +
        ' improvements',
    },
    {
      date: '2026-12-03',
      issues: ['449'],
      subject: 'Migrate `openCommonMenu()` to using `selectorIsMenu`',
    },
  ];

  /**
   * Implement HTML for a tabbed user interface.
   *
   * This version uses radio button/label pairs to select the active panel.
   *
   * @example
   * const tabby = new TabbedUI('Tabby Cat');
   * document.body.append(tabby.container);
   * tabby.addTab(helpTabDefinition);
   * tabby.addTab(docTabDefinition);
   * tabby.addTab(contactTabDefinition);
   * tabby.goto(helpTabDefinition.name);  // Set initial tab
   * tabby.next();
   * const entry = tabby.tabs.get(contactTabDefinition.name);
   * entry.classList.add('random-css');
   * entry.innerHTML += '<p>More contact info.</p>';
   */
  class TabbedUI {

    /* XXX: This class is going away, so not bothering with fixing. */
    /* eslint-disable no-shadow */

    /**
     * @param {string} name - Used to distinguish HTML elements and CSS
     * classes.
     */
    constructor(name) {
      this.#log = new NH.base.Logger(`TabbedUI ${name}`);
      this.#name = name;
      this.#idName = NH.base.safeId(name);
      this.#id = NH.base.uuId(this.#idName);
      this.#container = document.createElement('section');
      this.#container.id = `${this.#id}-container`;
      this.#installControls();
      this.#container.append(this.#nav);
      this.#installStyle();
      this.#log.log(`${this.#name} constructed`);
    }

    /** @type {external:Element} */
    get container() {
      return this.#container;
    }

    /**
     * @typedef {object} TabEntry
     * @memberof module:linkedin-tool~TabbedUI~
     * @property {string} name - Tab name.
     * @property {external:Element} label - Tab label, so CSS can be applied.
     * @property {external:Element} panel - Tab panel, so content can be
     * updated.
     */

    /** @type {Map<string,TabEntry>} */
    get tabs() {
      const entries = new Map();
      for (const label of this.#nav.querySelectorAll(
        ':scope > label[data-tabbed-name]'
      )) {
        entries.set(label.dataset.tabbedName, {label: label});
      }
      for (const panel of this.container.querySelectorAll(
        `:scope > .${this.#idName}-panel`
      )) {
        entries.get(panel.dataset.tabbedName).panel = panel;
      }
      return entries;
    }

    /**
     * A string of HTML or a prebuilt Element.
     * @typedef {(string|Element)} TabContent
     * @memberof module:linkedin-tool~TabbedUI~
     */

    /**
     * @typedef {object} TabDefinition
     * @memberof module:linkedin-tool~TabbedUI~
     * @property {string} name - Tab name.
     * @property {TabContent} content - Initial content.
     */

    /** @param {TabDefinition} tab - The new tab. */
    addTab(tab) {
      const me = 'addTab';
      this.#log.entered(me, tab);

      const {
        name,
        content,
      } = tab;
      const idName = NH.base.safeId(name);
      const input = this.#createInput(name, idName);
      const label = this.#createLabel(name, input, idName);
      const panel = this.#createPanel(name, idName, content);
      input.addEventListener('change', this.#onChange.bind(this, panel));
      this.#nav.before(input);
      this.#navSpacer.before(label);
      this.container.append(panel);

      const inputChecked =
            `#${this.container.id} > ` +
            `input[data-tabbed-name="${name}"]:checked`;
      this.#style.textContent +=
        `${inputChecked} ~ nav > [data-tabbed-name="${name}"] {` +
        ' border-bottom: 3px solid black;' +
        '}\n';
      this.#style.textContent +=
        `${inputChecked} ~ div[data-tabbed-name="${name}"] {` +
        ' display: flex;' +
        '}\n';

      this.#log.leaving(me);
    }

    /** Activate the next tab. */
    next() {
      const me = 'next';
      this.#log.entered(me);

      this.#switchTab(NH.base.ONE_ITEM);

      this.#log.leaving(me);
    }

    /** Activate the previous tab. */
    prev() {
      const me = 'prev';
      this.#log.entered(me);

      this.#switchTab(-NH.base.ONE_ITEM);

      this.#log.leaving(me);
    }

    /** @param {string} name - Name of the tab to activate. */
    goto(name) {
      const me = 'goto';
      this.#log.entered(me, name);

      const controls = this.#getTabControls();
      const control = controls.find(item => item.dataset.tabbedName === name);
      control.click();

      this.#log.leaving(me);
    }

    #container
    #id
    #idName
    #log
    #name
    #nav
    #navSpacer
    #nextButton
    #prevButton
    #style

    /**
     * Installs basic CSS styles for the UI.
     *
     * @method
     */
    #installStyle = () => {
      this.#style = document.createElement('style');
      this.#style.id = `${this.#id}-style`;
      const styles = [
        `#${this.container.id} {` +
          ' flex-grow: 1; overflow-y: hidden; display: flex;' +
          ' flex-direction: column;' +
          '}',
        `#${this.container.id} > input { display: none; }`,
        `#${this.container.id} > nav { display: flex; flex-direction: row; }`,
        `#${this.container.id} > nav button { border-radius: 50%; }`,
        `#${this.container.id} > nav > label {` +
          ' cursor: pointer;' +
          ' margin-top: 1ex; margin-left: 1px; margin-right: 1px;' +
          ' padding: unset;' +
          '}',
        `#${this.container.id} > nav > .spacer {` +
          ' margin-left: auto; margin-right: auto;' +
          ' border-right: 1px solid black;' +
          '}',
        `#${this.container.id} label::before { all: unset; }`,
        `#${this.container.id} label::after { all: unset; }`,
        // Panels are both flex items AND flex containers.
        `#${this.container.id} .${this.#idName}-panel {` +
          ' display: none; overflow-y: auto; flex-grow: 1;' +
          ' flex-direction: column;' +
          '}',
        '',
      ];
      this.#style.textContent = styles.join('\n');
      document.head.prepend(this.#style);
    }

    /**
     * Get the tab controls currently in the container.
     *
     * @method
     * @returns {Element[]} Control elements for the tabs.
     */
    #getTabControls = () => {
      const controls = Array.from(this.container.querySelectorAll(
        ':scope > input'
      ));
      return controls;
    }

    /**
     * Switch to an adjacent tab.
     *
     * @method
     * @param {number} direction - Either 1 or -1.
     * @fires Event#change
     */
    #switchTab = (direction) => {
      const me = 'switchTab';
      this.#log.entered(me, direction);

      const controls = this.#getTabControls();
      this.#log.log('controls:', controls);
      let idx = controls.findIndex(item => item.checked);
      if (idx === NH.base.NOT_FOUND) {
        idx = 0;
      } else {
        idx = (idx + direction + controls.length) % controls.length;
      }
      controls[idx].click();

      this.#log.leaving(me);
    }

    /**
     * @method
     * @param {string} name - Human readable name for tab.
     * @param {string} idName - Normalized to be CSS class friendly.
     * @returns {external:Element} Input portion of the tab.
     */
    #createInput = (name, idName) => {
      const me = 'createInput';
      this.#log.entered(me);

      const input = document.createElement('input');
      input.id = `${this.#idName}-input-${idName}`;
      input.name = `${this.#idName}`;
      input.dataset.tabbedId = `${this.#idName}-input-${idName}`;
      input.dataset.tabbedName = name;
      input.type = 'radio';

      this.#log.leaving(me, input);
      return input;
    }

    /**
     * @method
     * @param {string} name - Human readable name for tab.
     * @param {external:Element} input - Input element associated with this
     * label.
     * @param {string} idName - Normalized to be CSS class friendly.
     * @returns {external:Element} Label portion of the tab.
     */
    #createLabel = (name, input, idName) => {
      const me = 'createLabel';
      this.#log.entered(me);

      const label = document.createElement('label');
      label.dataset.tabbedId = `${this.#idName}-label-${idName}`;
      label.dataset.tabbedName = name;
      label.htmlFor = input.id;
      label.innerText = `[${name}]`;

      this.#log.leaving(me, label);
      return label;
    }

    /**
     * @method
     * @param {string} name - Human readable name for tab.
     * @param {string} idName - Normalized to be CSS class friendly.
     * @param {TabContent} content - Initial content.
     * @returns {external:Element} Panel portion of the tab.
     */
    #createPanel = (name, idName, content) => {
      const me = 'createPanel';
      this.#log.entered(me);

      const panel = document.createElement('div');
      panel.dataset.tabbedId = `${this.#idName}-panel-${idName}`;
      panel.dataset.tabbedName = name;
      panel.classList.add(`${this.#idName}-panel`);
      if (content instanceof Element) {
        panel.append(content);
      } else {
        panel.innerHTML = badPolicy(content);
      }

      this.#log.leaving(me, panel);
      return panel;
    }

    /**
     * Event handler for change events.  When the active tab changes, this
     * will resend an 'expose' event to the associated panel.
     *
     * @method
     * @param {external:Element} panel - The panel associated with this tab.
     * @param {Event} evt - The original change event.
     * @fires Event#expose
     */
    #onChange = (panel, evt) => {
      const me = 'onChange';
      this.#log.entered(me, evt, panel);

      panel.dispatchEvent(new Event('expose'));

      this.#log.leaving(me);
    }

    /**
     * Installs navigational control elements.
     *
     * @method
     */
    #installControls = () => {
      this.#nav = document.createElement('nav');
      this.#nav.id = `${this.#id}-controls`;
      this.#navSpacer = document.createElement('span');
      this.#navSpacer.classList.add('spacer');
      this.#prevButton = document.createElement('button');
      this.#nextButton = document.createElement('button');
      this.#prevButton.innerText = '←';
      this.#nextButton.innerText = '→';
      this.#prevButton.dataset.name = 'prev';
      this.#nextButton.dataset.name = 'next';
      this.#prevButton.addEventListener('click', () => this.prev());
      this.#nextButton.addEventListener('click', () => this.next());
      // XXX: Cannot get 'button' elements to style nicely, so cheating by
      // wrapping them in a label.
      const prevLabel = document.createElement('label');
      const nextLabel = document.createElement('label');
      prevLabel.append(this.#prevButton);
      nextLabel.append(this.#nextButton);
      this.#nav.append(this.#navSpacer, prevLabel, nextLabel);
    }

  }

  /**
   * A table with collapsible sections.
   *
   * @extends NexusHoratio.widget.Widget
   */
  class AccordionTableWidget extends NH.widget.Widget {

    /** @param {string} instanceName - Name for this instance. */
    constructor(instanceName) {
      super(instanceName, 'table');
      this.logger.log(`${this.name} constructed`);
    }

    /**
     * This becomes the current section.
     * @param {string} section - Name of the new section.
     * @returns {external:Element} The new section.
     */
    addSection(section) {
      this.#currentSection = document.createElement('tbody');
      this.#currentSection.id = NH.base.safeId(`${this.id}-${section}`);
      this.container.append(this.#currentSection);
      return this.#currentSection;
    }

    /**
     * Add a row of header cells to the current section.
     * @param {...string} items - To make up the row cells.
     */
    addHeader(...items) {
      this.#addRow('th', ...items);
    }

    /**
     * Add a row of data cells to the current section.
     * @param {...string} items - To make up the row cells.
     */
    addData(...items) {
      this.#addRow('td', ...items);
    }

    #currentSection

    /**
     * Add a row to the current section.
     *
     * @method
     * @param {string} type - Cell type, typically 'td' or 'th'.
     * @param {...string} items - To make up the row cells.
     */
    #addRow = (type, ...items) => {
      const tr = document.createElement('tr');
      for (const item of items) {
        const cell = document.createElement(type);
        cell.innerHTML = badPolicy(item);
        tr.append(cell);
      }
      this.#currentSection.append(tr);
    }

  }

  /**
   * @external VMShortcuts
   * @see {@link https://violentmonkey.github.io/guide/keyboard-shortcuts/}
   */

  /**
   * Integrates {@link external:VMShortcuts} with {@link
   * NexusHoratio.nav.Shortcut Shortcut}s.
   *
   * Instances of classes that have {@link NexusHoratio.nav.Shortcut Shortcut}
   * properties on them can be added and removed to each instance of this
   * service.  The shortcuts will be enabled/disabled as the service is
   * activated/deactivated.  This can allow each service to have different
   * groups of shortcuts present.
   *
   * All {@link NexusHoratio.nav.Shortcut Shortcut}s tie into {@link
   * external:VMShortcuts}'s conditions.  These conditions are added once
   * during instantiation and default to '!inputFocus'.
   *
   * The built in handler for browser `focus` events to update 'inputFocus'
   * can be enabled by executing:
   *
   * @example
   * VMKeyboardService.start();
   *
   * @extends NexusHoratio.base.Service
   */
  class VMKeyboardService extends NH.base.Service {

    /** @inheritdoc */
    constructor(instanceName) {
      super(instanceName);
      VMKeyboardService.#services.add(this);
      this.on('activate', this.#onActivate)
        .on('deactivate', this.#onDeactivate);
    }

    static keyMap = new Map([
      ['LEFT', '←'],
      ['UP', '↑'],
      ['RIGHT', '→'],
      ['DOWN', '↓'],
    ]);

    // eslint-disable-next-line require-jsdoc
    static set condition(val) {
      this.#shortcutOptions.condition = val;
    }

    /** @type {Set<module:linkedin-tool~VMKeyboardService>} */
    static get services() {
      return new Set(this.#services.values());
    }

    /** Add listener. */
    static start() {
      this.#listenForFocus(document);
    }

    /** Remove listener. */
    static stop() {
      for (const el of this.#listenForFocusElements.values()) {
        el.removeEventListener('focus', this.#onFocus, this.#focusOption);
      }
    }

    /**
     * Set the keyboard context to a specific value.
     *
     * @param {string} context - The name of the context.
     * @param {object} state - What the value should be.
     */
    static setKeyboardContext(context, state) {
      for (const service of this.#services) {
        for (const keyboard of service.#keyboards.values()) {
          keyboard.setContext(context, state);
        }
      }
    }

    /**
     * Parse a {@link NexusHoratio.nav.Shortcut#seq Shortcut#seq} and wrap it
     * in HTML.
     *
     * @example
     * 'a c-b' ->
     *   '<kbd><kbd>a</kbd> then <kbd>Ctrl</kbd> + <kbd>b</kbd></kbd>'
     * @param {NexusHoratio.nav.Shortcut#seq} seq - Keystroke sequence.
     * @returns {string} Appropriately wrapped HTML.
     */
    static parseSeq(seq) {

      /**
       * Convert a VM.shortcut style into an HTML snippet.
       *
       * @param {IShortcutKey} key - A particular key press.
       * @returns {string} HTML snippet.
       */
      function reprKey(key) {
        if (key.base.length === NH.base.ONE_ITEM) {
          if ((/\p{Uppercase_Letter}/u).test(key.base)) {
            key.base = key.base.toLowerCase();
            key.modifierState.s = true;
          }
        } else {
          key.base = key.base.toUpperCase();
          const mapped = VMKeyboardService.keyMap.get(key.base);
          if (mapped) {
            key.base = mapped;
          }
        }
        const sequence = [];
        if (key.modifierState.c) {
          sequence.push('Ctrl');
        }
        if (key.modifierState.a) {
          sequence.push('Alt');
        }
        if (key.modifierState.s) {
          sequence.push('Shift');
        }
        sequence.push(key.base);
        return sequence.map(c => `<kbd>${c}</kbd>`)
          .join('+');
      }
      const res = VM.shortcut.normalizeSequence(seq, true)
        .map(key => reprKey(key))
        .join(' then ');
      return `<kbd>${res}</kbd>`;
    }

    /** @type {boolean} */
    get active() {
      return this.#active;
    }

    /** @type {?string} */
    get note() {
      return this.#note;
    }

    /** @type {NexusHoratio.nav.Shortcut[]} */
    get shortcuts() {
      return this.#shortcuts;
    }

    /**
     * @param {?string} note - A note to add to the keyboard help menu (falsy
     * value will remove).
     * @returns {module:linkedin-tool~VMKeyboardService} This instance, for
     * chaining.
     */
    setNote(note) {
      this.#note = note;
      return this;
    }

    /**
     * @param {object} instance - Object with {@link NexusHoratio.nav.Shortcut
     * Shortcut} properties.
     * @returns {module:linkedin-tool~VMKeyboardService} This instance, for
     * chaining.
     */
    addInstance(instance) {
      const me = this.addInstance.name;
      this.logger.entered(me, instance);

      if (this.#keyboards.has(instance)) {
        this.logger.log('Already registered');
      } else {
        const keyboard = new VM.shortcut.KeyboardService();
        for (const [key, value] of Object.entries(instance)) {
          if (value.self instanceof NH.nav.Shortcut) {
            // While we are here, give the function a name.
            Object.defineProperty(value, 'name', {value: key});
            keyboard.register(
              value.self.seq, value, VMKeyboardService.#shortcutOptions
            );
          }
        }
        this.#keyboards.set(instance, keyboard);
        this.#rebuildShortcuts();
      }

      this.logger.leaving(me);
      return this;
    }

    /**
     * @param {object} instance - Object with {@link NexusHoratio.nav.Shortcut
     * Shortcut} properties.
     * @returns {module:linkedin-tool~VMKeyboardService} This instance, for
     * chaining.
     */
    removeInstance(instance) {
      const me = this.removeInstance.name;
      this.logger.entered(me, instance);

      if (this.#keyboards.has(instance)) {
        const keyboard = this.#keyboards.get(instance);
        keyboard.disable();
        this.#keyboards.delete(instance);
        this.#rebuildShortcuts();
      } else {
        this.logger.log('Was not registered');
      }

      this.logger.leaving(me);
      return this;
    }

    static #focusOption = {
      capture: true,
    };

    static #lastFocusedElement = null;
    static #listenForFocusElements = new Set();
    static #services = new Set();

    /**
     * Initial options for all shortcuts.
     *
     * @type {VM.shortcut.IShortcutOptions}
     */
    static #shortcutOptions = {
      condition: '!inputFocus',
      caseSensitive: true,
    };

    /**
     * @method
     * @param {external:Element} element - Element that gets a listener.
     */
    static #listenForFocus = (element) => {
      this.#listenForFocusElements.add(element);
      element.addEventListener('focus', this.#onFocus, this.#focusOption);
    }

    /**
     * Handle focus event to determine if shortcuts should be disabled.
     *
     * @method
     * @param {Event} evt - Standard 'focus' event.
     */
    static #onFocus = (evt) => {
      let target = evt.target;
      for (
        let shadow = null;
        (shadow = target.shadowRoot ?? null) !== null;
      ) {
        this.#listenForFocus(shadow);
        target = shadow.activeElement;
      }
      if (this.#lastFocusedElement &&
          target !== this.#lastFocusedElement) {
        this.#lastFocusedElement = null;
        this.setKeyboardContext('inputFocus', false);
      }
      if (NH.web.isInput(target)) {
        this.setKeyboardContext('inputFocus', true);
        this.#lastFocusedElement = target;
      }
    }

    #active = false;
    #keyboards = new Map();
    #note
    #shortcuts = [];

    #onActivate = () => {
      for (const keyboard of this.#keyboards.values()) {
        keyboard.enable();
      }
      this.#active = true;
    }

    #onDeactivate = () => {
      for (const keyboard of this.#keyboards.values()) {
        keyboard.disable();
      }
      this.#active = false;
    }

    #rebuildShortcuts = () => {
      this.#shortcuts = [];
      for (const instance of this.#keyboards.keys()) {
        for (const prop of Object.values(instance)) {
          if (prop.self instanceof NH.nav.Shortcut) {
            this.#shortcuts.push({seq: prop.self.seq, desc: prop.self.desc});
          }
        }
      }
    }

  }

  /* eslint-disable require-jsdoc */
  class ParseSeqTestCase extends NH.xunit.TestCase {

    testNormalInputs() {
      const tests = [
        {text: 'q', expected: '<kbd><kbd>q</kbd></kbd>'},
        {text: 's-q', expected: '<kbd><kbd>Shift</kbd>+<kbd>q</kbd></kbd>'},
        {text: 'Q', expected: '<kbd><kbd>Shift</kbd>+<kbd>q</kbd></kbd>'},
        {text: 'a b', expected: '<kbd><kbd>a</kbd> then <kbd>b</kbd></kbd>'},
        {text: '<', expected: '<kbd><kbd><</kbd></kbd>'},
        {text: 'C-q', expected: '<kbd><kbd>Ctrl</kbd>+<kbd>q</kbd></kbd>'},
        {text: 'c-q', expected: '<kbd><kbd>Ctrl</kbd>+<kbd>q</kbd></kbd>'},
        {text: 'c-a-t',
          expected: '<kbd><kbd>Ctrl</kbd>+<kbd>Alt</kbd>+' +
       '<kbd>t</kbd></kbd>'},
        {text: 'a-c-T',
          expected: '<kbd><kbd>Ctrl</kbd>+<kbd>Alt</kbd>+' +
       '<kbd>Shift</kbd>+<kbd>t</kbd></kbd>'},
        {text: 'c-down esc',
          expected: '<kbd><kbd>Ctrl</kbd>+<kbd>↓</kbd> ' +
       'then <kbd>ESC</kbd></kbd>'},
        {text: 'alt-up tab',
          expected: '<kbd><kbd>Alt</kbd>+<kbd>↑</kbd> ' +
       'then <kbd>TAB</kbd></kbd>'},
        {text: 'shift-X control-alt-del',
          expected: '<kbd><kbd>Shift</kbd>+<kbd>x</kbd> ' +
       'then <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>DEL</kbd></kbd>'},
        {text: 'c-x c-v',
          expected: '<kbd><kbd>Ctrl</kbd>+<kbd>x</kbd> ' +
       'then <kbd>Ctrl</kbd>+<kbd>v</kbd></kbd>'},
        {text: 'a-x enter',
          expected: '<kbd><kbd>Alt</kbd>+<kbd>x</kbd> ' +
       'then <kbd>ENTER</kbd></kbd>'},
      ];
      for (const {text, expected} of tests) {
        this.assertEqual(VMKeyboardService.parseSeq(text), expected, text);
      }
    }

    testKonamiCode() {
      this.assertEqual(VMKeyboardService.parseSeq(
        'up up down down left right left right b shift-a enter'
      ),
      '<kbd><kbd>↑</kbd> then <kbd>↑</kbd> then <kbd>↓</kbd> ' +
      'then <kbd>↓</kbd> then <kbd>←</kbd> then <kbd>→</kbd> ' +
      'then <kbd>←</kbd> then <kbd>→</kbd> then <kbd>b</kbd> ' +
      'then <kbd>Shift</kbd>+<kbd>a</kbd> then <kbd>ENTER</kbd></kbd>');
    }

    static { this.register(); }

  }
  /* eslint-enable */

  /**
   * LinkedIn specific information.
   *
   * @extends NexusHoratio.spa.Details
   */
  class LinkedIn extends NH.spa.Details {

    /** @hideconstructor */
    constructor() {
      super();
      this.#navbarMutationObserver = new MutationObserver(
        this.#navbarHandler
      );
      this.#navbarResizeObserver = new ResizeObserver(
        this.#navbarHandler
      );
      this.ready = this.#waitUntilPageLoadedEnough();

      // The default reprString wraps in double-quotes.
      this.#typeTool.addReprFunc('String', x => x);

      this.dispatcher.on('initialize', this.#onInit);

      if (litOptions.enableAlertUnsupportedPages) {
        this.dispatcher.on('activated', this.#onActivateUnsupportedPageCheck);
      }
    }

    static errorMarker = '---';

    /**
     * CSS class name common for primary scrollers.
     *
     * @type {string}
     */
    static get scrollerPrimaryClassName() {
      return this.#scrollerPrimaryClassName;
    }

    /**
     * CSS class name common for secondary scrollers.
     *
     * @type {string}
     */
    static get scrollerSecondaryClassName() {
      return this.#scrollerSecondaryClassName;
    }

    /**
     * LinkedIn's common aside used in many layouts.
     *
     * @type {string}
     */
    static get selectorIsAside() {
      return this.#is(this.#selectorAsideString);
    }

    /**
     * LinkedIn's common floating menu.
     *
     * @type {string}
     */
    static get selectorIsFloatingUiPortal() {
      return this.#is(this.#selectorFloatingUiPortalString);
    }

    /**
     * LinkedIn's common menu selectors (:is(...) variant).
     *
     * @type {string}
     */
    static get selectorIsMenu() {
      return this.#is(this.#selectorMenuString);
    }

    /**
     * LinkedIn's profile in the navbar (:is(...) variant).
     *
     * @type {string}
     */
    static get selectorIsNavbarProfileItem() {
      return this.#is(this.#selectorNavbarProfileItemString);
    }

    /**
     * LinkedIn's common page ready selector.
     *
     * @type {string}
     */
    static get selectorIsPageReady() {
      return this.#is(this.#selectorPageReadyString);
    }

    /**
     * LinkedIn's primary content for many layouts (:is(...) variant).
     *
     * @type {string}
     */
    static get selectorIsPrimaryContent() {
      return this.#is(this.#selectorPrimaryContentString);
    }

    /**
     * LinkedIn's common navigation bar (:is(...) variant).
     *
     * @type {string}
     */
    static get selectorIsPrimaryNav() {
      return this.#is(this.#selectorPrimaryNavString);
    }

    /**
     * LinkedIn's common sidebar used in many layouts (:is(...) variant).
     *
     * @type {string}
     */
    static get selectorIsSidebar() {
      return this.#is(this.#selectorSidebarString);
    }

    /**
     * @returns {TabbedUI~TabDefinition} Where to find documentation and
     * file bugs.
     */
    static aboutTab() {
      const issuesLink = this.#ghUrl('labels/linkedin-tool');
      const newIssueLink = this.#ghIssue('new/choose');
      const newGfIssueLink = this.#gfUrl('feedback');
      const releaseNotesLink = this.#gfUrl('versions');

      const content = [
        `<p>This is information about the <b>${APP_LONG}</b> ` +
          'userscript, a type of add-on.  It is not associated with ' +
          'LinkedIn Corporation in any way.</p>',
        '<p>Documentation can be found on ' +
          `<a href="${GM.info.script.supportURL}">GitHub</a>.  Release ` +
          'notes are automatically generated on ' +
          `<a href="${releaseNotesLink}">Greasy Fork</a>.</p>`,
        '<p>Existing issues are also on GitHub ' +
          `<a href="${issuesLink}">here</a>.</p>`,
        '<p>New issues or feature requests can be filed on GitHub (account ' +
          `required) <a href="${newIssueLink}">here</a>.  Then select the ` +
          'appropriate issue template to get started.  Or, on Greasy Fork ' +
          `(account required) <a href="${newGfIssueLink}">here</a>.  ` +
          'Review the <b>Errors</b> tab for any useful information.</p>',
        '',
      ];

      const tab = {
        name: 'About',
        content: content.join('\n'),
      };

      return tab;
    }

    /**
     * @param {string} variant - Migration text, one of `spa` or `lit`.
     * @returns {TabbedUI~TabDefinition} Initial placeholder for error
     * logging.
     */
    static errorTab(variant) {
      return {
        name: 'Errors',
        content: [
          '<p>Any information in the text box below could be helpful in ' +
            'fixing a bug.</p>',
          '<p>The content can be edited and then included in a bug ' +
            'report.  Different errors should be separated by ' +
            `"${this.errorMarker}".</p>`,
          '<p><b>Please remove any identifying information before ' +
            'including it in a bug report!</b></p>',
          this.errorPlatformInfo(),
          `<textarea data-${variant}-id="errors" spellcheck="false" ` +
            'placeholder="No errors logged yet."></textarea>',
        ].join(''),
      };
    }

    /**
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    static ckeyIdentifier(element) {
      const me = LinkedIn.ckeyIdentifier.name;
      this.logger?.entered(me, element);

      const content = element?.getAttribute(CKEY);

      this.logger?.leaving(me, content);
      return content;
    }

    /**
     * Generate information about the current environment useful in bug
     * reports.
     * @returns {string} Text with some wrapped in a `pre` element.
     */
    static errorPlatformInfo() {
      const header = 'Please consider including some of the following ' +
            'information in any bug report:';

      const msgs = NH.userscript.environmentData();
      msgs.push('Other libraries:', ` VM.shortcut: ${VM.shortcut.version}`);

      return `${header}<pre>${msgs.join('\n')}</pre>`;
    }

    /**
     * Combine text from child headers.
     *
     * @param {external:Element} element - Element to examine.
     * @param {number} level - Header level to use.
     * @returns {string} Combined header text.
     */
    static hN(element, level) {
      return element.querySelectorAll(`h${level}`)
        .values()
        .map(x => x.innerText.trim())
        .toArray()
        .join('; ');
    }

    /**
     * Combine text from child headers.
     *
     * @param {external:Element} element - Element to examine.
     * @returns {string} Combined header text.
     */
    static h1(element) {
      const level = 1;
      return this.hN(element, level);
    }

    /**
     * Combine text from child headers.
     *
     * @param {external:Element} element - Element to examine.
     * @returns {string} Combined header text.
     */
    static h2(element) {
      const level = 2;
      return this.hN(element, level);
    }

    urlChangeMonitorSelector = 'html';

    /** @type {NexusHoratio.base.Dispatcher} */
    get dispatcher2() {
      return this.#dispatcher;
    }

    /**
     * @typedef {object} LicenseData
     * @memberof module:linkedin-tool~LinkedIn~
     * @property {string} id - SPDX id for the license.
     * @property {string} url - License URL.
     * @property {string} content - From the `license` GM resource.
     */

    /** @type {module:linkedin-tool~LinkedIn~LicenseData} */
    get licenseData() {
      const me = 'get licenseData';
      this.logger.entered(me);

      if (!this.#licenseData) {
        this.#licenseData = {id: 'License'};
        this.#licenseData.html = GM.getResourceText?.('license');
        this.#licenseData.url = GM.getResourceUrl?.('license');
        if (!this.#licenseData.html && !this.#licenseData.url) {
          this.#licenseData.html = 'Userscript manager cannot extract' +
            ' license information.';
        }
      }

      if (this.#licenseData.html) {
        this.#licenseData.html = Promise.resolve(this.#licenseData.html);
      }
      if (this.#licenseData.url) {
        this.#licenseData.url = Promise.resolve(this.#licenseData.url);
      }

      this.logger.leaving(me, this.#licenseData);
      return this.#licenseData;
    }

    /** @type {external:Element} */
    get navbar() {
      return this.#navbar;
    }

    /** @type {module:linkedin-tool~LinkedIn.Style} */
    get pageStyle() {
      return this.#pageStyle;
    }

    /** @type {boolean} */
    get registrationComplete() {
      return this.#registrationComplete;
    }

    // eslint-disable-next-line require-jsdoc
    set registrationComplete(val) {
      this.#registrationComplete = Boolean(val);
    }

    /**
     * Scroll common sidebar into view and move focus to it.
     *
     * @method
     */
    focusOnSidebar = () => {
      const sidebar = document.querySelector(LinkedIn.selectorIsSidebar);
      if (sidebar) {
        NH.web.focusOnTree(sidebar);
      }
    }

    /**
     * Scroll common aside (right-hand sidebar) into view and move focus to
     * it.
     *
     * @method
     */
    focusOnAside = () => {
      const aside = document.querySelector(LinkedIn.selectorIsAside);
      if (aside) {
        NH.web.focusOnTree(aside);
      }
    }

    /** @returns {TabbedUI~TabDefinition} News information. */
    newsTab() {  // eslint-disable-line max-lines-per-function, max-statements
      const me = this.newsTab.name;
      this.logger.entered(me);

      const {dates, knownIssues} = this.#preprocessKnownIssues();

      const reader = new commonmark.Parser();
      const writer = new commonmark.HtmlRenderer();

      const content = [
        'This is a manually curated list of changes over the last' +
          ' month or so that:',
        '',
        '* Added new features like support for new pages or more hotkeys',
        '* Explicitly fixed a bug',
        '* May cause a user noticeable change',
        '',
        'See the **About** tab for instructions on' +
          ' finding all changes by release.',
        '<div>',
        ' <input type="checkbox" id="lit-news-read-toggle"/>',
        ' <label for="lit-news-read-toggle">Mark news as read.</label>',
        '</div>',
        '',
        '---',
      ];

      const dateHeader = '###';
      const issueHeader = '####';

      for (const [date, items] of dates) {
        content.push(`${dateHeader} ${date}`);
        for (const [issue, subjects] of items) {
          const ki = knownIssues.get(issue);
          let title = ki.title;
          if (issue) {
            const link = this.constructor.#ghIssue(issue);
            title = `[${title}](${link})`;
          }
          content.push(
            `${issueHeader} ${title}`
          );
          for (const subject of subjects) {
            content.push(`* ${subject}`);
          }
          content.push('');
        }
        content.push('---');
      }

      const tab = {
        name: 'News',
        content: writer.render(reader.parse(content.join('\n'))),
      };

      this.#newsHash = NH.base.strHash(tab.content);

      this.logger.leaving(me);
      return tab;
    }

    /**
     * @returns {TabbedUI~TabDefinition} License information.
     */
    licenseTab() {
      const me = this.licenseTab.name;
      this.logger.entered(me);

      const {id, url, html} = this.licenseData;
      const license = F.b('iframe')
        .attrSet('title', id)
        .attrSet('style', 'flex-grow: 1;')
        .build();

      if (html) {
        html.then((res) => {
          license.srcdoc = badPolicy(res);
        });
      } else {
        url.then((res) => {
          license.src = res;
        });
      }

      const tab = {
        name: 'License',
        content: license,
      };

      this.logger.leaving(me, tab);
      return tab;
    }

    static #icon =
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"' +
      ' fill="currentColor"' +
      ' viewBox="0 0 24 24" data-supported-dps="24x24">' +
      '<defs>' +
      '<mask id="a" maskContentUnits="objectBoundingBox">' +
      '<path fill="#fff" d="M0 0h1v1H0z"/>' +
      '<circle cx=".5" cy=".5" r=".25"/>' +
      '</mask>' +
      '<mask id="b" maskContentUnits="objectBoundingBox">' +
      '<path fill="#fff" mask="url(#a)" d="M0 0h1v1H0z"/>' +
      '<rect x="0.375" y="-0.05" height="0.35" width="0.25"' +
      ' transform="rotate(30 0.5 0.5)"/>' +
      '</mask>' +
      '</defs>' +
      '<rect x="9.5" y="7" width="5" height="10"' +
      ' transform="rotate(45 12 12)"/>' +
      '<circle cx="6" cy="18" r="5" mask="url(#a)"/>' +
      '<circle cx="18" cy="6" r="5" mask="url(#b)"/>' +
      '</svg>';

    static #scrollerPrimaryClassName = 'lit-scroller-primary';
    static #scrollerSecondaryClassName = 'lit-scroller-secondary';

    static #selectorAsideArray = [
      // Style 1
      'aside.scaffold-layout__aside',
      // Style 1.5 (Saved Posts)
      'main.grid > section + aside',
      // Style 2
      '#workspace > div > div > section + aside',
      // Style 2.1
      '#workspace > div > div > div > div > div > section + aside',
      // Style 2.2 (Single Event)
      '#workspace > div > div > div > div > div > div > div > div > aside',
    ];

    static #selectorAsideString = this.#selectorAsideArray.join(',');
    static #selectorFloatingUiPortalString = '[data-floating-ui-portal]';
    static #selectorMenuString = [':has(> * > svg[id^="ellipses"]'];
    static #selectorNavbarProfileItemString = '#meMenuV2WideComponentRef';

    static #selectorPageReadyArray = [
      // Style 1
      'footer.global-footer-compact',
      // Style 2
      '#linkedin-logo-xxsmall',
    ];

    static #selectorPageReadyString = this.#selectorPageReadyArray.join(',');

    static #selectorPrimaryContentArray = [
      // Style 1
      '.scaffold-layout main',
      // Style 1.5 (Saved Posts)
      'main.grid > section',
      // Style 2
      '#workspace > div > div > section',
      // Style 2.1
      '#workspace > div > div > div > div > div > section',
      // Style 2.2 (Single Event)
      '#workspace > div > div > div > div > div > div > div > section',
    ];

    static #selectorPrimaryContentString = this.#selectorPrimaryContentArray
      .join(',');

    static #selectorPrimaryNavArray = [
      // Style 1
      '#global-nav',
      // Style 2 (#dialog-header is an ad container)
      '#root header:not(#dialog-header)',
    ];

    static #selectorPrimaryNavString = this
      .#selectorPrimaryNavArray.join(',');

    static #selectorSidebarArray = [
      // Style 1
      'aside.scaffold-layout__sidebar',
      // Style 1.5 (Saved Posts)
      'main.grid > aside:has(+ section)',
      // Style 2
      '#workspace > div > div > aside:has(+ section)',
    ];

    static #selectorSidebarString = this.#selectorSidebarArray.join(',');

    /**
     * Create a Greasy Fork project URL.
     *
     * @method
     * @param {string} path - Portion of the URL.
     * @returns {string} Full URL.
     */
    static #gfUrl = (path) => {
      const base = 'https://greasyfork.org/en/scripts/472097-linkedin-tool';
      const url = `${base}/${path}`;
      return url;
    }

    /**
     * Create a GitHub project URL.
     *
     * @method
     * @param {string} path - Portion of the URL.
     * @returns {string} Full URL.
     */
    static #ghUrl = (path) => {
      const base = 'https://github.com/nexushoratio/userscripts';
      const url = `${base}/${path}`;
      return url;
    }

    /**
     * Create a GitHub issue URL.
     *
     * @method
     * @param {string} issue - Issue portion of the URL.
     * @returns {string} Full URL.
     */
    static #ghIssue = (issue) => {
      const url = this.#ghUrl(`issues/${issue}`);
      return url;
    }

    /**
     * Wrap a CSS selector in `:is(...)`.
     *
     * @param {string} selector - CSS selector.
     * @returns {string} The wrapped variant.
     */
    static #is = (selector) => {
      const res = `:is(${selector})`;
      return res;
    }

    #badgeErrorResultsStyle2
    #badgeErrorStyle1
    #badgeErrorStyle2
    #badgeNewsResultsStyle2
    #badgeNewsStyle1
    #badgeNewsStyle2
    #dispatcher = new NH.base.Dispatcher('errors', 'news');
    #errorText
    #globals
    #iframeDoc
    #infoKeyboard
    #infoTabs
    #infoWidget
    #licenseData
    #navbar
    #navbarMutationObserver
    #navbarResizeObserver
    #newsHash
    #newsQueue = new NH.base.MessageQueue();
    #newsReadToggle
    #ourMenuItemStyle1
    #ourMenuItemStyle2
    #pageStyle
    #registrationComplete = false;
    #shortcutsWidget
    #typeTool = new NH.xunit.TypeTool();

    #onInit = () => {
      const me = this.#onInit.name;
      this.logger.entered(me);

      this.#checkForNews();

      VMKeyboardService.condition = '!inputFocus && !inDialog';
      VMKeyboardService.start();

      this.logger.leaving(me);
    }

    /**
     * @method
     * @implements {NexusHoratio.base.Dispatcher~Handler}
     * @param {string} type - Event type.
     * @param {NexusHoratio.spa.Page~Pages} pages - Updated pages information.
     */
    #onActivateUnsupportedPageCheck = (type, pages) => {
      const me = this.#onActivateUnsupportedPageCheck.name;
      this.logger.entered(me, type);

      const ignoredPathname = (/.*/u).toString();
      const filtered = pages.active.values()
        .filter(x => x.pathname.toString() !== ignoredPathname)
        .map(x => x.pathname)
        .toArray();

      if (!filtered.length && this.registrationComplete) {
        NH.base.issues.post('Unsupported page:', window.location);
      }

      this.logger.leaving(me);
    }

    #checkForNews = () => {
      const me = this.#checkForNews.name;
      this.logger.entered(me);

      if (this.#newsHash) {
        const prev = litOptions.latestNewsRead;
        const news = this.#newsHash !== prev;

        this.#newsQueue.post(news);
        this.#newsReadToggle.checked = !news;
      }

      this.logger.leaving(me);
    }

    /**
     * @method
     * @param {external:Element} element - Starting element to avoid another
     * query.
     * @returns {module:linkedin-tool~LinkedIn.Style} Guessed style.
     */
    #guessPageStyle = (element) => {
      const me = this.#guessPageStyle.name;
      this.logger.entered(me, element);

      const hint = element.closest('[id]').id;
      this.logger.log('hint', hint);
      let pageStyle = null;

      switch (hint) {
        case 'global-nav':
          pageStyle = LinkedIn.Style.ONE;
          break;
        case 'root':
          pageStyle = LinkedIn.Style.TWO;
          break;
        default:
          pageStyle = LinkedIn.Style.UNKNOWN;
      }

      this.logger.leaving(me, pageStyle);
      return pageStyle;
    }

    /**
     * Hang out until the navigation bar has stabilized.
     *
     * @method
     */
    #waitUntilPageLoadedEnough = async () => {
      const me = this.#waitUntilPageLoadedEnough.name;
      this.logger.entered(me);

      // Wait for page to hopefully settle.
      await NH.web.waitForSelector(
        `${LinkedIn.selectorIsPrimaryNav} svg`
      );

      this.#finishConstruction();

      this.logger.leaving(me);
    }

    /**
     * Do the bits that were waiting on the page.
     *
     * @method
     */
    #finishConstruction = () => {
      const me = this.#finishConstruction.name;
      this.logger.entered(me);

      this.#createInfoWidget();
      this.#addInfoTabs();
      this.#addLitStyle();
      this.#findNavbar();

      this.logger.leaving(me);
    }

    #newsReadToggleHandler = () => {
      const me = this.#newsReadToggleHandler.name;
      this.logger.entered(me, this.#newsReadToggle.checked);

      const newsRead = this.#newsReadToggle.checked;

      this.#newsQueue.post(!newsRead);
      if (newsRead) {
        litOptions.latestNewsRead = this.#newsHash;
      } else {
        litOptions.latestNewsRead = 'marked-unread';
      }
      saveOptions(litOptions);

      this.logger.leaving(me);
    }

    #createInfoWidget = () => {
      const me = this.#createInfoWidget.name;
      this.logger.entered(me);

      this.#infoWidget = new NH.widget.Info(APP_LONG);
      const widget = this.#infoWidget.container;
      widget.classList.add('lit-info');
      document.body.prepend(widget);
      const dismissId = NH.base.safeId(`${widget.id}-dismiss`);

      const infoName = this.#infoName(dismissId);
      const instructions = this.#infoInstructions();

      widget.append(infoName, instructions);

      document.getElementById(dismissId)
        .addEventListener('click', () => {
          this.#infoWidget.close();
        });

      this.#infoKeyboard = new VM.shortcut.KeyboardService();
      widget.addEventListener('open', this.#onOpenInfo);
      widget.addEventListener('close', this.#onCloseInfo);

      this.logger.leaving(me);
    }

    /**
     * @method
     * @param {string} dismissId - Element #id to give dismiss button.
     * @returns {external:Element} For the info widget name header.
     */
    #infoName = (dismissId) => {
      const el = F.b('div')
        .classAdd('lit-justify', 'bob')
        .append(
          F.b('span')
            .append(F.b('b')
              .append(APP_LONG), ' - v',
            GM.info.script.version),
          F.b('span')
            .append(F.b('button')
              .attrSet('id', dismissId)
              .append('X'))
        )
        .build();
      return el;
    }

    /**
     * @method
     * @returns {external:Element} Instructions for navigating the info
     * widget.
     */
    #infoInstructions = () => {
      const instructions = document.createElement('div');
      instructions.classList.add('lit-justify');
      instructions.classList.add('lit-instructions');
      const left = VMKeyboardService.parseSeq('c-left');
      const right = VMKeyboardService.parseSeq('c-right');
      const esc = VMKeyboardService.parseSeq('esc');
      instructions.innerHTML =
        `<span>Use the ${left} and ${right} keys or click to select ` +
        'tab</span>' +
        `<span>Hit ${esc} to close</span>`;

      return instructions;
    }

    #onOpenInfo = () => {
      VMKeyboardService.setKeyboardContext('inDialog', true);
      this.#infoKeyboard.enable();
      this.#buildShortcutsInfo();
      this.logger.log('info opened');
    }

    /**
     * Force any 'focus' handlers to run.
     *
     * @method
     */
    #forceFocusEvent = () => {
      document.activeElement.dispatchEvent(new Event('focus'));
    }

    #onCloseInfo = () => {
      this.#infoKeyboard.disable();
      VMKeyboardService.setKeyboardContext('inDialog', false);
      // Force this to run on the next event loop.
      setTimeout(this.#forceFocusEvent, 0);
      this.logger.log('info closed');
    }

    /**
     * Create CSS styles for stuff specific to LinkedIn Tool.
     *
     * @method
     */
    #addLitStyle = () => {  // eslint-disable-line max-lines-per-function
      const style = document.createElement('style');
      style.id = `${this.id}-style`;
      const styles = [
        ':root {' +
          ' --lit-color-positive: #01754f;' +
          ' --lit-color-negative: #cb112d;' +
          '}',
        '.lit-positive {' +
          ' color: white;' +
          ' background-color: var(--lit-color-positive);' +
          '}',
        '.lit-negative {' +
          ' background-color: var(--lit-color-negative);' +
          '}',
        `.${LinkedIn.scrollerPrimaryClassName} {` +
          ' border-color: orange !important;' +
          ' border-style: solid !important;' +
          ' border-width: medium !important;' +
          ' scroll-margin-bottom: 3em;' +
          '}',
        `.${LinkedIn.scrollerSecondaryClassName} {` +
          ' border-color: red !important;' +
          ' border-style: solid !important;' +
          ' border-width: thin !important;' +
          ' scroll-margin-bottom: 3em;' +
          '}',
        '.lit-info:modal {' +
          ' height: 100%;' +
          ' width: 65rem;' +
          ' font-size: 1.6rem;' +
          ' line-height: 1.5em;' +
          ' display: flex;' +
          ' flex-direction: column;' +
          '}',
        '.lit-justify {' +
          ' display: flex;' +
          ' flex-direction: row;' +
          ' justify-content: space-between;' +
          '}',
        '.lit-instructions {' +
          ' padding-bottom: 1ex;' +
          ' border-bottom: 1px solid black;' +
          ' margin-bottom: 5px;' +
          '}',
        '.lit-info button {' +
          ' border-width: 1px;' +
          ' border-style: solid;' +
          ' border-radius: 1em;' +
          ' padding: 3px;' +
          '}',
        '.lit-info code {' +
          ' background-color: ButtonFace;' +
          ' font-family: monospace;' +
          '}',
        '.lit-info input {' +
          ' opacity: unset !important;' +
          '}',
        '.lit-info kbd > kbd {' +
          ' font-size: 0.85em;' +
          ' padding: 0.07em;' +
          ' border-width: 1px;' +
          ' border-style: solid;' +
          '}',
        '.lit-info p {' +
          ' margin-bottom: 1em;' +
          '}',
        '.lit-info ul {' +
          ' list-style: unset;' +
          ' padding-inline: revert;' +
          '}',
        '.lit-info th {' +
          ' padding-top: 1em;' +
          ' text-align: left;' +
          '}',
        '.lit-info td:first-child {' +
          ' white-space: nowrap;' +
          ' text-align: right;' +
          ' padding-right: 0.5em;' +
          '}',
        '.lit-info textarea[data-lit-id="errors"] {' +
          ' flex-grow: 1;' +
          ' resize: none;' +
          '}',
        '.lit-kbd-service-active th {' +
          ' background-color: lightgray;' +
          '}',
        '.lit-menu-badge-news-style1 {' +
          ' top: 1.35rem !important;' +
          ' --color-alert: var(--lit-color-positive) !important;' +
          '}',
        '.lit-menu-badge-news-style2 {' +
          ' align-items: center;' +
          ' background-color: var(--lit-color-positive);' +
          ' border-radius: 1.2rem;' +
          ' color-scheme: light;' +
          ' color: white;' +
          ' display: flex;' +
          ' font-size: 1.2rem;' +
          ' font-weight: 600;' +
          ' height: 1.6rem;' +
          ' inset-block-start: -0.2rem;' +
          ' inset-inline-start: 100%;' +
          ' justify-content: center;' +
          ' margin-inline-start: -0.8rem;' +
          ' min-width: 1.6rem;' +
          ' padding-inline-end: 0.4rem;' +
          ' padding-inline-start: 0.4rem;' +
          ' position: absolute;' +
          ' top: 1.6rem;' +
          ' z-index: 100;' +
          '}',
        '.lit-menu-badge-news-style2::after {' +
          ' background: white;' +
          ' border-radius: 50%;' +
          ' content: "";' +
          ' height: 0.6rem;' +
          ' width: 0.6rem;' +
          '}',
        '.lit-menu-badge-error {' +
          ' align-items: center;' +
          ' background-color: var(--lit-color-negative);' +
          ' border-radius: 1.2rem;' +
          ' color-scheme: light;' +
          ' color: white;' +
          ' display: flex;' +
          ' font-size: 1.2rem;' +
          ' font-weight: 600;' +
          ' height: 1.6rem;' +
          ' inset-block-end: 1.8rem;' +
          ' inset-block-start: -0.2rem;' +
          ' inset-inline-start: 100%;' +
          ' justify-content: center;' +
          ' line-height: 15px;' +
          ' margin-inline-start: -0.8rem;' +
          ' min-width: 1.6rem;' +
          ' padding-inline-end: 0.4rem;' +
          ' padding-inline-start: 0.4rem;' +
          ' position: absolute;' +
          ' width: fit-content;' +
          ' z-index: 100;' +
          '}',
        // Get rid of the donut
        '.lit-menu-badge-error::after {' +
          ' content: none !important;' +
          '}',
        '.lit-menu-badge-hide {' +
          ' opacity: 0;' +
          '}',
      ];
      style.textContent = styles.join('\n');
      document.head.append(style);
    }

    /**
     * Update Errors tab label based upon value.
     *
     * @method
     * @param {number} count - Number of errors currently logged.
     */
    #updateInfoErrorsLabel = (count) => {
      const me = this.#updateInfoErrorsLabel.name;
      this.logger.entered(me, count);

      const label = this.#infoTabs.tabs.get('Errors').label;
      if (count) {
        this.#infoTabs.goto('Errors');
        label.classList.add('lit-negative');
      } else {
        label.classList.remove('lit-negative');
      }

      this.logger.leaving(me);
    }

    /**
     * @method
     * @param {Event} evt - The 'change' event.
     */
    #errorTextHandler = (evt) => {
      const me = this.#errorTextHandler.name;
      this.logger.entered(me, evt);

      const count = evt.target.value
        .split('\n')
        .filter(x => x === LinkedIn.errorMarker).length;
      this.dispatcher2.fire('errors', count);
      this.#updateInfoErrorsLabel(count);

      this.logger.leaving(me);
    }

    #addInfoTabsHandlers = () => {
      const me = this.#addInfoTabsHandlers.name;
      this.logger.entered(me);

      this.#infoKeyboard.register('c-right', this.#nextTab);
      this.#infoKeyboard.register('c-left', this.#prevTab);

      this.#newsReadToggle = document.querySelector('#lit-news-read-toggle');
      this.#newsReadToggle.addEventListener(
        'change', this.#newsReadToggleHandler
      );
      this.#newsQueue.listen(this.#newsListener);

      this.#errorText = document.querySelector('[data-lit-id="errors"]');
      this.#errorText.addEventListener('change', this.#errorTextHandler);
      issuesForLinkedIn.listen(this.#issueListener);

      this.logger.leaving(me);
    }

    #addInfoTabs = () => {
      const me = this.#addInfoTabs.name;
      this.logger.entered(me);

      const tabs = [
        this.#shortcutsTab(),
        LinkedIn.aboutTab(),
        this.newsTab(),
        LinkedIn.errorTab('lit'),
        this.licenseTab(),
      ];

      this.#infoTabs = new TabbedUI(APP_LONG);

      for (const tab of tabs) {
        this.#infoTabs.addTab(tab);
      }
      this.#infoTabs.goto(tabs[0].name);

      this.#infoWidget.container.append(this.#infoTabs.container);

      this.#addInfoTabsHandlers();

      this.logger.leaving(me);
    }

    #nextTab = () => {
      this.#infoTabs.next();
    }

    #prevTab = () => {
      this.#infoTabs.prev();
    }

    #toolButtonHandler = () => {
      this.#infoWidget.open();
    }

    /**
     * Determine the style property differences between two elements.
     *
     * @method
     * @param {external:Element} el1 - The first element.
     * @param {external:Element} el2 - The second element.
     * @param {Set<string>} ignore - A collection of style properties to
     * ignore.
     * @returns {string[]} Style properties present in the first, but not
     * the second element, formatted to add to this source file.
     */
    #findMissingStyleProperties = (el1, el2, ignore) => {
      const me = this.#findMissingStyleProperties.name;
      this.logger.entered(me, el1, el2, ignore);

      const missing = new Map();
      const styles1 = getComputedStyle(el1);
      const styles2 = getComputedStyle(el2);
      const set1 = new Set([...styles1]);
      const set2 = new Set([...styles2]);
      for (const prop of set1.union(set2)
        .difference(ignore)) {
        const val1 = styles1.getPropertyValue(prop);
        const val2 = styles2.getPropertyValue(prop);
        if (val1 !== val2) {
          missing.set(prop, val1);
        }
      }

      const results = [];
      for (const [key, value] of missing.entries()) {
        results.push(`' ${key}: ${value};' +`);
      }

      this.logger.leaving(me, results);
      return results.sort();
    }

    /**
     * Update news badge as appropriate.
     *
     * @method
     * @implements {NexusHoratio.base.Dispatcher~Handler}
     * @param {string} eventType - Event type.
     * @param {boolean} show - Whether to show the badge or not.
     */
   #newsHandlerBadgeStyle1 = (eventType, show) => {
     const me = this.#newsHandlerBadgeStyle1.name;
     this.logger.entered(me, eventType, show);

     if (show) {
       this.#badgeNewsStyle1.classList.add('notification-badge--show');
     } else {
       this.#badgeNewsStyle1.classList.remove('notification-badge--show');
     }

     this.logger.leaving(me);
   }

    /**
     * Update error badge as appropriate.
     *
     * @method
     * @implements {NexusHoratio.base.Dispatcher~Handler}
     * @param {string} eventType - Event type.
     * @param {number} count - Number of errors currently logged.
     */
    #errorHandlerBadgeStyle1 = (eventType, count) => {
      const me = this.#errorHandlerBadgeStyle1.name;
      this.logger.entered(me, eventType, count);

      this.#badgeErrorStyle1
        .querySelector('.notification-badge__count').innerText = `${count}`;

      if (count) {
        this.#badgeErrorStyle1.classList.add('notification-badge--show');
      } else {
        this.#badgeErrorStyle1.classList.remove('notification-badge--show');
      }

      this.logger.leaving(me);
    }

    /**
     * Tweak the internals of whatever random element we cloned.
     *
     * @method
     * @param {external:Element} button - The newly created button.
     */
    #finishButtonStyle1 = (button) => {
      const title = button.querySelector('.global-nav__primary-link-text');
      title.innerText = APP_SHORT;
      title.setAttribute('title', APP_SHORT);
    }

    /**
     * @method
     * @param {external:Element} element - Element that will hold the badges.
     */
    #assembleBadgesStyle1 = (element) => {
      this.#badgeErrorStyle1 = element.querySelector(
        '.notification-badge'
      );
      this.#badgeNewsStyle1 = this.#badgeErrorStyle1.cloneNode(true);
      this.#badgeNewsStyle1
        .classList.add('lit-menu-badge-news-style1');
      this.#badgeErrorStyle1.after(this.#badgeNewsStyle1);

      // Style-1 badges are easy to switch between counting or not.  This
      // makes sure we are in the correct mode for each badge.
      let count = this.#badgeErrorStyle1
        .querySelector('.notification-badge__no-count');
      count?.classList.remove('notification-badge__no-count');
      count?.classList.add('notification-badge__count');
      count = this.#badgeNewsStyle1
        .querySelector('.notification-badge__count');
      count?.classList.remove('notification-badge__count');
      count?.classList.add('notification-badge__no-count');

      let a11y = this.#badgeErrorStyle1.querySelector('.a11y-text');
      if (a11y) {
        a11y.innerText = `${APP_LONG} error count`;
      }
      a11y = this.#badgeNewsStyle1.querySelector('.a11y-text');
      if (a11y) {
        a11y.innerText = `${APP_LONG} news notifications`;
      }

    }

    #createMenuItemStyle1 = () => {
      const me = this.#createMenuItemStyle1.name;
      this.logger.entered(me, this.#navbar);

      // Making the assumption that the there is at least one item with a
      // badge and it is an anchor.
      let item = this.#navbar
        .querySelector('.global-nav__primary-item:has(.notification-badge)');
      const subItem = item.querySelector('a');
      item = item.cloneNode(false);

      const button = document.createElement('button');
      button.classList.add('global-nav__primary-link');

      button.append(...Array.from(subItem.childNodes)
        .map(x => x.cloneNode(true))
        .map((x) => {
          x.removeAttribute?.('id');
          return x;
        }));

      const svg = button.querySelector('svg');
      if (svg) {
        svg.parentElement.innerHTML = LinkedIn.#icon;
        item.append(button);

        this.#finishButtonStyle1(button);
        this.#assembleBadgesStyle1(button);

        button.addEventListener('click', this.#toolButtonHandler);
        this.#ourMenuItemStyle1 = item;
        this.dispatcher2.on('errors', this.#errorHandlerBadgeStyle1);
        this.dispatcher2.on('news', this.#newsHandlerBadgeStyle1);
      }

      this.logger.leaving(me, this.#ourMenuItemStyle1);
    }

    /**
     * Update news badge as appropriate.
     *
     * @method
     * @implements {NexusHoratio.base.Dispatcher~Handler}
     * @param {string} eventType - Event type.
     * @param {boolean} show - Whether to show the badge or not.
     */
   #newsHandlerBadgeStyle2 = (eventType, show) => {
     const me = this.#newsHandlerBadgeStyle2.name;
     this.logger.entered(me, eventType, show, this.#badgeNewsStyle2);

     if (show) {
       this.#badgeNewsStyle2.classList.remove('lit-menu-badge-hide');
     } else {
       this.#badgeNewsStyle2.classList.add('lit-menu-badge-hide');
     }

     this.logger.leaving(me);
   }

    /**
     * Updates error badge as appropriate.
     *
     * @method
     * @implements {NexusHoratio.base.Dispatcher~Handler}
     * @param {string} eventType - Event type.
     * @param {number} count - Number of errors currently logged.
     */
    #errorHandlerBadgeStyle2 = (eventType, count) => {
      const me = this.#errorHandlerBadgeStyle2.name;
      this.logger.entered(me, eventType, count);

      this.#badgeErrorStyle2.innerText = `${count}`;

      if (count) {
        this.#badgeErrorStyle2
          .classList.remove('lit-menu-badge-hide');
      } else {
        this.#badgeErrorStyle2.classList.add('lit-menu-badge-hide');
      }

      this.logger.leaving(me);
    }

    /**
     * Tweak the internals of whatever random element we cloned.
     *
     * @method
     * @param {external:Element} button - The newly created button.
     */
    #finishButtonStyle2 = (button) => {
      // Grab the common obfuscated class names
      const buttons = this.#navbar.querySelectorAll('li > button');
      const buttonClasses = new Set(buttons[0].classList)
        .intersection(new Set(buttons[1].classList));

      button.ariaLabel = APP_SHORT;
      button.removeAttribute('aria-current');
      button.className = [...buttonClasses].join(' ');

      const textNodes = Array.from(button.querySelectorAll('*'))
        .filter(el => el.childNodes[0]?.nodeType === Node.TEXT_NODE);

      textNodes[0].innerText = APP_SHORT;
    }

    /**
     * @method
     * @param {external:Element} element - Element that will hold the badges.
     */
    #assembleBadgesStyle2 = (element) => {
      this.#badgeErrorStyle2 = document.createElement('span');
      this.#badgeErrorStyle2.classList.add('lit-menu-badge-error');
      this.#badgeNewsStyle2 = document.createElement('span');
      this.#badgeNewsStyle2.classList.add(
        'lit-menu-badge-news-style2', 'lit-menu-badge-hide'
      );
      element.append(this.#badgeErrorStyle2, this.#badgeNewsStyle2);
    }

    #createMenuItemStyle2 = () => {
      const me = this.#createMenuItemStyle2.name;
      this.logger.entered(me, this.#navbar);

      const item = document
        .querySelector(LinkedIn.selectorIsNavbarProfileItem)
        ?.cloneNode(true);
      if (item) {
        item.innerHTML = badPolicy(this.#navbar
          ?.querySelector('li')?.innerHTML);
      }

      // The page may not have settled down yet, so check each bit carefully.
      const button = item.querySelector('button');
      if (button) {
        const svg = button.querySelector('svg');
        if (svg) {
          const svgParent = svg.parentElement;
          svg.outerHTML = badPolicy(LinkedIn.#icon);

          button.querySelector('svg + span')
            ?.remove();

          this.#finishButtonStyle2(button);
          this.#assembleBadgesStyle2(svgParent);

          button.addEventListener('click', this.#toolButtonHandler);
          this.#ourMenuItemStyle2 = item;
          this.dispatcher2.on('errors', this.#errorHandlerBadgeStyle2);
          this.dispatcher2.on('news', this.#newsHandlerBadgeStyle2);
        }
      }

      this.logger.leaving(me, this.#ourMenuItemStyle2);
    }

    /**
     * Connect our menu item to the navbar if necessary.
     *
     * It will always go after "Me" menu item.
     *
     * This supports both Styles 1 and 2.
     *
     * @method
     * @param {external:Element} menuItem - The menu item to connect.
     * @param {string} selector - The CSS selector for "Me".
     */
    #connectMenuItem = (menuItem, selector) => {
      const me = this.#connectMenuItem.name;
      this.logger.entered(me, menuItem, selector);

      if (this.#navbar) {
        if (!menuItem.isConnected) {
          this.logger.log('Will connect menu item to', this.#navbar);

          const navMe = this.#navbar.querySelector(selector);
          this.logger.log('navMe', navMe);

          if (navMe) {
            navMe.after(menuItem);
          } else {
            // If the site changed and we cannot insert ourself after the Me
            // menu item, then go first.
            this.#navbar.prepend(menuItem);
            NH.base.issues.post(
              'Unable to find the Profile navbar item.',
              'LIT menu installed in non-standard location.'
            );
          }
          this.#checkForNews();
          this.#refreshErrors();
        }
      }

      this.logger.leaving(me);
    }

    #ensureMenuStyle1 = () => {
      const me = this.#ensureMenuStyle1.name;
      this.logger.entered(me, this.#ourMenuItemStyle1);

      if (this.#pageStyle === LinkedIn.Style.ONE) {
        if (!this.#ourMenuItemStyle1) {
          this.#createMenuItemStyle1();
        }
        if (this.#ourMenuItemStyle1) {
          this.#connectMenuItem(
            this.#ourMenuItemStyle1, '.global-nav__me, .global-nav__me-v2'
          );
        }
      }

      this.logger.leaving(me);
    }

    #compareBadgeErrorStyle2 = () => {
      const me = this.#compareBadgeErrorStyle2.name;
      this.logger.entered(me);

      // Only do this once.
      if (!this.#badgeErrorResultsStyle2 &&
          this.#badgeErrorStyle2?.isConnected) {
        this.logger.log('checking error badge', this.#badgeErrorStyle2);
        // Some badges are bad examples, so skip them using :not().
        const badges = this.#navbar
          .querySelectorAll('svg:not([id^="home"]) + span');
        if (badges.length > NH.base.ONE_ITEM) {
          const ignore = new Set([
            'bottom',
            'inline-size',
            'inset-block-end',
            'inset-inline-end',
            'opacity',
            'perspective-origin',
            'right',
            'transform-origin',
            'width',
          ]);
          const results = this.#findMissingStyleProperties(
            badges[0], this.#badgeErrorStyle2, ignore
          );
          if (results.length) {
            NH.base.issues.post(
              'Style-2 error badge needs updating:', results.join('\n')
            );
          }
          this.#badgeErrorResultsStyle2 = results;
        }
      }

      this.logger.leaving(me);
    }

    #compareBadgeNewsStyle2 = () => {
      const me = this.#compareBadgeNewsStyle2.name;
      this.logger.entered(me);

      // Only do this once.
      if (!this.#badgeNewsResultsStyle2 &&
          this.#badgeNewsStyle2?.isConnected) {
        this.logger.log('checking error badge', this.#badgeNewsStyle2);
        const badge = this.#navbar
          .querySelector('svg[id^="home"] + span');
        if (badge) {
          const ignore = new Set([
            'background-color',
            'bottom',
            'inset-block-end',
            'inset-block-start',
            'opacity',
            'top',
          ]);
          const results = this.#findMissingStyleProperties(
            badge, this.#badgeNewsStyle2, ignore
          );
          if (results.length) {
            NH.base.issues.post(
              'Style-2 news badge needs updating:', results.join('\n')
            );
          }
          this.#badgeNewsResultsStyle2 = results;
        }
      }

      this.logger.leaving(me);
    }

    #compareBadgesStyle2 = () => {
      const me = this.#compareBadgesStyle2.name;
      this.logger.entered(me);

      this.#compareBadgeErrorStyle2();
      this.#compareBadgeNewsStyle2();

      this.logger.leaving(me);
    }

    /**
     * Update News tab label as appropriate.
     *
     * @method
     * @param {boolean} highlight - Whether to show the badge or not.
     */
    #updateInfoNewsLabel = (highlight) => {
      const me = this.#updateInfoNewsLabel.name;
      this.logger.entered(me, highlight);

      const litLabel = this.#infoTabs.tabs.get('News').label;

      if (highlight) {
        this.#infoTabs.goto('News');
        litLabel.classList.add('lit-positive');
      } else {
        litLabel.classList.remove('lit-positive');
      }

      this.logger.leaving(me);
    }

    /**
     * Decisions about news could be made before the UI is available.
     *
     * @method
     */
    #newsListener = (...msgs) => {
      const me = this.#newsListener.name;
      this.logger.entered(me, msgs);

      for (const msg of msgs) {
        this.dispatcher2.fire('news', msg);
        this.#updateInfoNewsLabel(msg);
      }

      this.logger.leaving(me);
    }

    #ensureMenuStyle2 = () => {
      const me = this.#ensureMenuStyle2.name;
      this.logger.entered(me, this.#ourMenuItemStyle2);

      if (this.#pageStyle === LinkedIn.Style.TWO) {
        if (!this.#ourMenuItemStyle2) {
          this.#createMenuItemStyle2();
        }
        if (this.#ourMenuItemStyle2) {
          this.#connectMenuItem(
            this.#ourMenuItemStyle2, LinkedIn.selectorIsNavbarProfileItem
          );
        }
        this.#compareBadgesStyle2();
      }

      this.logger.leaving(me);
    }

    /**
     * Find the nav links and ensure observers.
     *
     * @method
     */
    #findNavbar = () => {
      const me = this.#findNavbar.name;
      this.logger.entered(me, this.#navbar?.isConnected);

      if (!this.#iframeDoc) {
        const iframe = document
          .querySelector('iframe[data-testid]')
          ?.contentDocument;
        // Do not track the iframe until it has settled a bit.
        if (iframe && iframe.URL !== 'about:blank') {
          this.#iframeDoc = iframe;
        }
      }

      let doObserve = !this.#navbar?.isConnected;

      const navbar = document.querySelector(
        LinkedIn.selectorIsPrimaryNav
      ) || this.#iframeDoc
        ?.querySelector(LinkedIn.selectorIsPrimaryNav);

      if (navbar) {
        const pageStyle = this.#guessPageStyle(navbar);
        doObserve ||= pageStyle !== this.#pageStyle;
        this.#pageStyle = pageStyle;
      }

      if (this.#navbar && navbar) {
        doObserve ||= !this.#navbar.isSameNode(navbar);
      }

      if (doObserve) {
        this.#navbar = navbar;
        this.#observeNavbar();
      }

      this.logger.leaving(me, this.#navbar);
    }

    /**
     * Reset observers for the navbar.
     *
     * @method
     */
    #observeNavbar = () => {
      const me = this.#observeNavbar.name;
      this.logger.entered(me, this.#navbar);

      this.#navbarMutationObserver.disconnect();
      this.#navbarResizeObserver.disconnect();

      if (this.#iframeDoc?.head) {
        this.#navbarMutationObserver.observe(
          this.#iframeDoc.head, {childList: true, subtree: true}
        );
      }

      if (this.#navbar) {
        this.#navbarMutationObserver.observe(
          this.#navbar, {childList: true, subtree: true}
        );
        this.#navbarResizeObserver.observe(this.#navbar);
      }

      this.logger.leaving(me);
    }

    /**
     * Recheck various items after a change to the navbar.
     *
     * @method
     * @fires 'resize'
     */
    #navbarHandler = () => {
      const me = this.#navbarHandler.name;
      this.logger.entered(me);

      this.#findNavbar();

      if (this.#navbar) {
        this.#ensureMenuStyle1();
        this.#ensureMenuStyle2();
      }

      this.logger.leaving(me);
    }

    /**
     * @method
     * @returns {TabbedUI~TabDefinition} Keyboard shortcuts listing.
     */
    #shortcutsTab = () => {
      this.#shortcutsWidget = new AccordionTableWidget('Shortcuts');

      const tab = {
        name: 'Keyboard Shortcuts',
        content: this.#shortcutsWidget.container,
      };
      return tab;
    }

    #buildShortcutsInfo = () => {
      const me = this.#buildShortcutsInfo.name;
      this.logger.entered(me);

      this.#shortcutsWidget.clear();

      const activeFirst = [
        ...VMKeyboardService.services.values()
          .filter(x => x.active),
        ...VMKeyboardService.services.values()
          .filter(x => !x.active),
      ];
      for (const service of activeFirst) {
        this.logger.log('service:', service.shortName, service.active);
        // Works in progress may not have any shortcuts yet.
        if (service.shortcuts.length) {
          const header = [];
          header.push(NH.base.simpleParseWords(service.shortName)
            .join(' '));
          if (service.note) {
            header.push(service.note);
          }
          const section = this.#shortcutsWidget.addSection(service.shortName);
          if (service.active) {
            section.classList.add('lit-kbd-service-active');
          }
          this.#shortcutsWidget.addHeader('', header.join(' '));
          for (const shortcut of service.shortcuts) {
            this.logger.log('shortcut:', shortcut);
            this.#shortcutsWidget.addData(
              `${VMKeyboardService.parseSeq(shortcut.seq)}:`, shortcut.desc
            );
          }
        }
      }

      this.logger.leaving(me);
    }

    /**
     * Post problems about stale issues.
     *
     * @method
     * @param {Set<string>} unknown - Issue ids referenced in news items but
     * not in {@link globalKnownIssues}.
     * @param {Set<string>} unused - Stale {@link globalKnownIssues} ids.
     * @param {Set<string>} old - Stale {@link globalNewsContent} entries.
     */
    #reportIssueProblems = (unknown, unused, old) => {
      for (const item of unknown) {
        NH.base.issues.post(
          'Unknown issue detected:', item, this.constructor.#ghIssue(item)
        );
      }

      for (const item of old) {
        NH.base.issues.post('Old news item:', item);
      }

      for (const item of unused.values()) {
        NH.base.issues.post(
          'Unused issue detected:',
          item,
          this.constructor.#ghIssue(item.issueId)
        );
      }
    }

    /**
     * @method
     * @returns {obj} dates and known issues.
     */
    #preprocessKnownIssues = () => {
      const thirtyDays = 30 * 24 * 60 * 60 * 1000;  // eslint-disable-line no-magic-numbers
      const oldestAllowedDate = litOptions.enableAlertOldNews
        ? Date.now() - thirtyDays
        : 0;

      const knownIssues = new Map(globalIssues.map(x => [x.issueId, x]));
      const unknownIssues = new Set();
      const unusedIssues = new Map(
        knownIssues
          .entries()
          .filter(x => x[1].date < oldestAllowedDate)
      );
      const oldItems = new Set();

      const dates = new NH.base.DefaultMap(
        () => new NH.base.DefaultMap(Array)
      );

      for (const item of globalNewsContent) {
        if (new Date(item.date) < oldestAllowedDate) {
          oldItems.add(item.subject);
        }
        for (const issue of item.issues) {
          unusedIssues.delete(issue);
          if (knownIssues.has(issue)) {
            dates.get(item.date)
              .get(issue)
              .push(item.subject);
          } else {
            unknownIssues.add(issue);
          }
        }
      }

      this.#reportIssueProblems(unknownIssues, unusedIssues, oldItems);

      return {
        dates: dates,
        knownIssues: knownIssues,
      };
    }

    /**
     * Send `change` event to the errors text area.
     *
     * @method
     */
    #refreshErrors = () => {
      const evt = new Event('change');
      this.#errorText.dispatchEvent(evt);
    }

    /**
     * Add content to the Errors tab so the user can use it to file feedback.
     *
     * @method
     * @param {string} content - Information to add.
     */
    #addError = (content) => {
      const repr = this.#typeTool.repr(content);
      this.#errorText.value += `${repr}\n`;

      if (content === LinkedIn.errorMarker) {
        this.#refreshErrors();
      }
    }

    /**
     * Add a marker to the Errors tab so the user can see where different
     * issues happened.
     *
     * @method
     */
    #addErrorMarker = () => {
      this.#addError(LinkedIn.errorMarker);
    }

    #issueListener = (...issues) => {
      for (const issue of issues) {
        this.#addError(issue);
      }
      this.#addErrorMarker();
    }

  }

  /**
   * Different implementation styles across LinkedIn over time.
   * @readonly
   * @enum {Symbol}
   */
  LinkedIn.Style = {
    UNKNOWN: Symbol.for('Style-0'),
    ONE: Symbol.for('Style-1'),
    TWO: Symbol.for('Style-2'),
  };

  Object.freeze(LinkedIn.Style);

  /**
   * Verify a {@link NexusHoratio.spa.Page Page} implementation and current
   * site style match.
   *
   * It will post a bug on mismatches.
   */
  class LinkedInStyleService extends NH.spa.Page.Service {

    /**
     * @param {string} instanceName - Custom portion of this instance.
     */
    constructor(instanceName) {
      super(instanceName);
      this.on('activate', this.#onActivate);
    }

    /**
     * @param {...module:linkedin-tool~LinkedIn.Style} styles - Styles allowed
     * for the page.
     * @returns {module:linkedin-tool~LinkedInStyleService} This instance, for
     * chaining.
     */
    addStyles(...styles) {
      for (const style of styles) {
        this.#allowedStyles.add(style);
      }
      return this;
    }

    #allowedStyles = new Set();

    #onActivate = () => {
      if (!this.#allowedStyles.has(this.page.spa.details.pageStyle)) {
        const style = this.page.spa.details.pageStyle.toString()
          .replace('Symbol(', '')
          .replace(')', '');
        NH.base.issues.post([
          `The page "${this.shortName}" was activated`,
          `with unsupported style: ${style}`,
        ].join(' '));
      }
    }

  }

  /**
   * LinkedIn Tool enhancements for {@link NexusHoratio.spa.Page spa.Page}.
   *
   * @extends NexusHoratio.spa.Page
   */
  class Page extends NH.spa.Page {

    /**
     * @param {NexusHoratio.spa.Page~PageDetails} details - Details about the
     * instance.
     */
    constructor(details = {}) {
      if (new.target === Page) {
        throw new TypeError('Abstract class; do not instantiate directly.');
      }
      super(details);

      this.logger.log('Adapter page constructed', this);
    }

    /**
     * Alias for `this.constructor`.
     *
     * @type {module:linkedin-tool~Page}
     */
    get ctor() {
      return this.constructor;
    }

    /**
     * Useful default for CSS class name.
     *
     * @type {string}
     */
    get scrollerClassName() {
      return this.cssClassName(['scroller']);
    }

    /**
     * Derive a CSS className from the name of the subclass.
     *
     * @method
     * @param {string[]} extras - Extract strings to add to the class name.
     * @returns {string} A CSS className.
     */
    cssClassName = (extras = []) => {
      const split = NH.base.simpleParseWords(this.name)
        .map(x => x.toLowerCase());
      const className = NH.base.safeId(['lit'].concat(split)
        .concat(extras)
        .join('-'));

      return className;
    }

    /**
     * A useful finder for many LIT pages.
     *
     * It finds the navbar and buffer for the content just below it.  This is
     * intended for use with {@link
     * module:linkedin-tool~Page.navbarAndFriendsElementsProcessor
     * navbarAndFriendsElementsProcessor}.
     *
     * @method
     * @implements {NexusHoratio.web.StyleService~Finder}
     * @returns {NexusHoratio.web.StyleService~ElementMap} Elements to
     * monitor.
     */
    navbarAndFriendsFinder = () => {
      const me = this.navbarAndFriendsFinder.name;
      this.logger.entered(me, this.spa.details.pageStyle);

      const elements = new Map();

      let content = document.querySelector(LinkedIn.selectorIsPrimaryContent)
        ?.parentElement;
      if (this.spa.details.pageStyle === LinkedIn.Style.TWO) {
        content = content?.parentElement;
      }

      elements.set('content', content);
      elements.set('navbar', this.spa.details.navbar);
      elements.set('toolbar', document.querySelector('[role="toolbar"]'));

      this.logger.leaving(me, elements);
      return elements;
    }

    /**
     * A useful processor for many LIT pages.
     *
     * It computes a top margin that works nicely for consistently positioning
     * items.
     *
     * @method
     * @implements {NexusHoratio.web.StyleService~ElementsProcessor}
     * @param {NexusHoratio.web.StyleService~ElementMap} elements - Elements
     * to examine.
     * @returns {NexusHoratio.web.StyleService~StyleProperties} Style
     * properties for to contribute.
     */
    navbarAndFriendsElementsProcessor = (elements) => {
      const me = this.navbarAndFriendsElementsProcessor.name;
      this.logger.entered(me, elements);

      const tops = [];
      const properties = new Map();

      for (const [key, value] of elements.entries()) {
        switch (key) {
          case 'navbar':
            if (value && this.spa.details.pageStyle === LinkedIn.Style.ONE) {
              tops.push(`${value.offsetHeight}px`);
            }
            break;
          case 'toolbar':
            if (value) {
              tops.push(`${value.offsetHeight}px`);
            }
            break;
          case 'content':
            if (value) {
              if (value.className === 'grid') {
                // Style-1.5
                tops.push(
                  getComputedStyle(value.parentElement).paddingBottom
                );
              } else {
                tops.push(getComputedStyle(value).marginTop);
              }
            }
            break;
          default:
            NH.base.issues.post(
              this.name, me, 'Unsupported element key:', key
            );
        }
      }

      if (tops.length) {
        const plus = tops.join(' + ');
        properties.set('scroll-margin-top', `calc(${plus})`);
      }

      this.logger.leaving(me, properties);
      return properties;
    }

    /** Configure a StyleService that works on most pages. */
    initNavbarAndFriendsStyleService() {
      const styleConfig = {
        className: this.scrollerClassName,
        finder: this.navbarAndFriendsFinder,
        elementsProcessor: this.navbarAndFriendsElementsProcessor,
      };
      this.addService(NH.web.StyleService, styleConfig);
    }

    /**
     * Wait for matching selector to disappear.
     *
     * This could possibly be rolled into {@link
     * NexusHoratio.web.waitForSelector}.
     *
     * @method
     * @param {string} selector - CSS selector.
     * @param {number} [timeout=0] - Time to wait in milliseconds, 0 disables.
     * @returns {Promise<NexusHoratio.web~Results>} Basically, something to
     * await on.
     */
    waitForSelectorToBeGone = (selector, timeout = 0) => {

      /**
       * @implements {NexusHoratio.web~Monitor}
       * @returns {NexusHoratio.web~Continuation} Indicate whether done
       * monitoring.
       */
      const monitor = () => {
        const element = document.querySelector(selector);
        if (element) {
          this.logger.log(`match for ${selector}`, element);
          return {done: false};
        }
        this.logger.log('And gone');
        return {done: true};
      };

      const what = {
        name: this.waitForSelectorToBeGone.name,
        base: document,
      };

      const how = {
        observeOptions: {childList: true, subtree: true},
        monitor: monitor,
        timeout: timeout,
      };

      return NH.web.otmot(what, how);
    }

    dismissFloatingUiPortal = async () => {
      const timeout = 2000;
      if (document.querySelector(LinkedIn.selectorIsFloatingUiPortal)) {
        document.dispatchEvent(
          new KeyboardEvent('keydown', {key: 'Escape'})
        );
        await this.waitForSelectorToBeGone(
          LinkedIn.selectorIsFloatingUiPortal, timeout
        );
      }
    }

    /**
     * Open the common menu.
     *
     * @param {external:Element} el - The container element for the menu
     * button.
     * @returns {boolean} Whether the menu was found and clicked.
     */
    openCommonMenu = (el) => {
      const rc = NH.web.clickElement(el, [LinkedIn.selectorIsMenu]);
      return rc;
    }

    /**
     * Open the common menu and click the requested item.
     *
     * @param {external:Element} el - The container element for the menu
     * button.
     * @param {string[]} selectors - CSS selectors used to find the correct
     * item in the menu.
     */
    activateMenuItem = async (el, selectors) => {
      const me = this.activateMenuItem.name;
      this.logger.entered(me, el, selectors);

      if (el) {
        await this.dismissFloatingUiPortal();
        if (this.openCommonMenu(el)) {
          try {
            const timeout = 2000;
            const ui = await NH.web.waitForSelector(
              LinkedIn.selectorIsFloatingUiPortal, timeout
            );
            await NH.web.waitForSelector(
              selectors, timeout, ui
            );
            NH.web.clickElement(ui, selectors);
          } catch (e) {
            this.logger.log('caught', e);
          }
        }
      }
      this.logger.leaving(me);
    }

    #klass

  }

  /* eslint-disable no-new */
  /* eslint-disable require-jsdoc */
  class LitPageTestCase extends NH.xunit.TestCase {

    static TestPage = class extends Page {}

    static CtorPage = class extends Page {

      /**
       * @alias CtorPage
       * @ignore
       */
      constructor() {
        super();

        this.ctor.#business = 'nunya';
      }

      static get businessClass() {
        return [this.#business, 'class'].join('-');
      }

      get businessInst() {
        return [this.ctor.#business, 'inst'].join('-');
      }

      static #business = 'uninit';

    }

    testAbstract() {
      this.assertRaises(TypeError, () => {
        new Page();
      });

      this.assertNoRaises(() => {
        new LitPageTestCase.TestPage();
      }, 'subclass passes');
    }

    testScrollerClassName() {
      const page = new LitPageTestCase.TestPage();

      this.assertEqual(
        page.scrollerClassName, 'lit-test-page-scroller'
      );
    }

    testCssClassName() {
      const page = new LitPageTestCase.TestPage();

      this.assertEqual(
        page.cssClassName(),
        'lit-test-page',
        'no arguments'
      );
      this.assertEqual(
        page.cssClassName([]),
        'lit-test-page',
        'empty array'
      );
      this.assertEqual(
        page.cssClassName(['single']),
        'lit-test-page-single',
        'single item'
      );
      this.assertEqual(
        page.cssClassName(
          ['multiple', 'items', 'here']
        ),
        'lit-test-page-multiple-items-here',
        'multiple items'
      );
      this.assertEqual(
        page.cssClassName(
          ['one two', 'three_four']
        ),
        'lit-test-page-one-two-three_four',
        'spaces and underscores'
      );
    }

    testCtor() {
      this.assertEqual(
        LitPageTestCase.CtorPage.businessClass, 'uninit-class', 'uninit'
      );
      const page = new LitPageTestCase.CtorPage();

      this.assertEqual(page.ctor, LitPageTestCase.CtorPage, 'equivalence');
      this.assertEqual(page.businessInst, 'nunya-inst', 'inst');
      this.assertEqual(
        LitPageTestCase.CtorPage.businessClass, 'nunya-class', 'static'
      );
    }

    static { this.register(); }

  }
  /* eslint-enable */

  /** Class for holding keystrokes that simplify debugging. */
  class DebugKeys {

    /** @hideconstructor */
    constructor() {
      this.#logger = new NH.base.Logger(`[${this.constructor.name}]`);
    }

    clearConsole = new NH.nav.Shortcut(
      'c-c c-c',
      'Clear the debug console',
      () => {
        NH.base.Logger.clear();
      }
    );

    activeElement = new NH.nav.Shortcut(
      'c-c c-a',
      'Log the active element',
      () => {
        let shadow = '';
        let target = document.activeElement;
        while (target.shadowRoot) {
          shadow = ' (shadow-dom)';
          target = target.shadowRoot.activeElement;
        }
        this.#logger.log(`activeElement${shadow}`, target);
      }
    );

    dumpWatched = new NH.nav.Shortcut(
      'c-c c-d',
      'Dump watched elements (help find a readySelector)',
      () => {
        const me = this.dumpWatched.name;
        this.#logger.entered(me);

        try {
          const byId = new NH.base.DefaultMap(Array);
          // Will get wrapped in a `:not(...)`
          const ignoredExtras = [
            'iframe',
            'img',
            'figure',
            '[class*="highcharts"]',
          ];

          // Eliminate element ids used more than once.
          document.querySelectorAll('[data-counter][id]')
            .values()
            .map(x => byId.get(x.id)
              .push(1))
            .toArray();

          const nots = byId.entries()
            .filter(x => x[1].length > 1)
            .map(x => `#${x[0]}`)
            .toArray()
            .concat(ignoredExtras)
            .map(x => `:not(${x})`)
            .join('');

          this.#logger.log(
            'watched',
            document.querySelectorAll(`[data-counter]${nots}`)
              .values()
              .map(x => [x.dataset.counter, x])
              .toArray()
              .sort((a, b) => b[0] - a[0])
          );
        } catch (e) {
          this.#logger.log('caught', e);
        }

        this.#logger.leaving(me);
      }
    );

    resetScrollers = new NH.nav.Shortcut(
      'c-c c-s',
      'Reset all Scroller IDs',
      () => {
        const me = this.resetScrollers.name;
        this.#logger.entered(me);

        let count = 0;
        for (const item of document.querySelectorAll('[data-scroller-id]')) {
          delete item.dataset.scrollerId;
          count += 1;
        }

        this.#logger.log('items reset:', count);

        this.#logger.leaving(me);
      }
    );

    #logger

  }

  /**
   * Class for handling aspects common across LinkedIn.
   *
   * This includes things like the global nav bar, information view, etc.
   *
   * @extends module:linkedin-tool~Page
   */
  class Global extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({spa: spa});

      spa.details.dispatcher
        .on('activate', this.#onHybridActivate);

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.ONE, LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
        .addInstance(this);
      if (litOptions.enableDevMode) {
        this.addService(VMKeyboardService)
          .setShortName(DebugKeys.name)
          .addInstance(new DebugKeys());
      }
    }

    info = new NH.nav.Shortcut(
      '?',
      'Show this information view',
      () => {
        if (this.spa.details.pageStyle === LinkedIn.Style.ONE) {
          this.#gotoNavButton(APP_SHORT);
        } else {
          this.#gotoNavLabel(APP_SHORT);
        }
      }
    );

    gotoSearch = new NH.nav.Shortcut(
      '/',
      'Go to Search box',
      () => {
        if (this.spa.details.pageStyle === LinkedIn.Style.ONE) {
          NH.web.clickElement(document, ['#global-nav-search button']);
        } else {
          const element = document.querySelector(
            `[${CKEY}="SearchResults_SearchTyahInputRef"]`
          );
          NH.web.focusOnElement(element);
        }
      }
    );

    goHome = new NH.nav.Shortcut(
      'g h',
      'Go Home (aka, Feed)',
      () => {
        if (this.spa.details.pageStyle === LinkedIn.Style.ONE) {
          this.#gotoNavLink('feed');
        } else {
          this.#gotoNavIcon('house');
        }
      }
    );

    gotoMyNetwork = new NH.nav.Shortcut(
      'g w',
      'Go to My Network',
      () => {
        this.#gotoNavLink('mynetwork');
      }
    );

    gotoJobs = new NH.nav.Shortcut(
      'g j',
      'Go to Jobs',
      () => {
        this.#gotoNavLink('jobs');
      }
    );

    gotoMessaging = new NH.nav.Shortcut(
      'g m',
      'Go to Messaging',
      () => {
        if (this.spa.details.pageStyle === LinkedIn.Style.ONE) {
          this.#gotoNavLink('messaging');
        } else {
          this.#gotoNavIcon('message');
        }
      }
    );

    gotoNotifications = new NH.nav.Shortcut(
      'g n',
      'Go to Notifications',
      () => {
        this.#gotoNavLink('notifications');
      }
    );

    gotoMenu = new NH.nav.Shortcut(
      'g =',
      'Go to More menu',
      () => {
        if (this.spa.details.pageStyle === LinkedIn.Style.ONE) {
          this.#gotoNavButton('More');
        } else {
          this.#gotoNavIcon('bars');
        }
      }
    );

    gotoProfile = new NH.nav.Shortcut(
      'g p',
      'Go to Profile (aka, Me)',
      () => {
        if (this.spa.details.pageStyle === LinkedIn.Style.ONE) {
          this.#gotoNavButton('Me');
        } else {
          NH.web.clickElement(
            document, [`${LinkedIn.selectorIsNavbarProfileItem} > div`]
          );
        }
      }
    );

    gotoBusiness = new NH.nav.Shortcut(
      'g b',
      'Go to Business',
      () => {
        if (this.spa.details.pageStyle === LinkedIn.Style.ONE) {
          this.#gotoNavButton('Business');
        } else {
          this.#gotoNavLabel('For Business');
        }
      }
    );

    gotoLearning = new NH.nav.Shortcut(
      'g l',
      'Go to Learning',
      () => {
        this.#gotoNavLink('learning');
      }
    );

    focusOnSidebar = new NH.nav.Shortcut(
      ',',
      'Focus on the left/top sidebar (not always present)',
      () => {
        this.spa.details.focusOnSidebar();
      }
    );

    focusOnAside = new NH.nav.Shortcut(
      '.',
      'Focus on the right/bottom sidebar (not always present)',
      () => {
        this.spa.details.focusOnAside();
      }
    );

    /**
     * Click on the requested link in the global nav bar.
     *
     * @method
     * @param {string} item - A portion of the target link.
     */
    #gotoNavLink = (item) => {
      const me = this.#gotoNavLink.name;
      this.logger.entered(me, item);

      // The navbar elements may be split across multiple containers.  So we
      // start at the navbar, then move up to find a container that has the
      // link.
      const target = `a[href*="/${item}"]`;
      this.spa.details.navbar
        .closest(`:has(${target})`)
        .querySelector(target)
        .click();

      this.logger.leaving(me);
    }

    /**
     * Click on the requested button in the global nav bar.
     *
     * @method
     * @param {string} item - Text on the target button.
     */
    #gotoNavButton = (item) => {
      const me = this.#gotoNavButton.name;
      this.logger.entered(me, item);

      this.spa.details.navbar
        .parentElement.parentElement.querySelectorAll('button')
        .values()
        .find(el => el.textContent.includes(item))
        ?.click();

      this.logger.leaving(me);
    }

    /**
     * Click on the requested button in the global nav bar.
     *
     * This uses the `svg.id` for selection.
     *
     * @method
     * @param {string} item - The prefix of the target icon name.
     */
    #gotoNavIcon = (item) => {
      const me = this.#gotoNavIcon.name;
      this.logger.entered(me, item);

      const svg = `svg[id^="${item}-"]`;
      this.spa.details.navbar.closest(`:has(${svg})`)
        ?.querySelector(`button:has(${svg})`)
        ?.click();

      this.logger.leaving(me);
    }

    /**
     * Click on the requested element in the Style-2 global nav bar.
     *
     * This uses the `aria-label`, which has the potential to be translated.
     *
     * @method
     * @param {string} item - The prefix for the target `aria-label`.
     */
    #gotoNavLabel = (item) => {
      const me = this.#gotoNavLabel.name;
      this.logger.entered(me, item);

      // The navbar elements may be split across two containers.  So we start
      // at the navbar, move up to find a container that has the label, then
      // back down.
      const target = `[aria-label^="${item}"]`;
      this.spa.details.navbar
        .closest(`:has(${target})`)
        .querySelector(target)
        .click();

      this.logger.leaving(me);
    }

    /**
     * @todo [(#295)](https://github.com/nexushoratio/userscripts/issues/295)
     * This is a hack.  Find a more principled solution.
     *
     * @method
     */
    #onHybridActivate = () => {
      const me = this.#onHybridActivate.name;
      this.logger.entered(me, this.spa.details.pageStyle);

      const main = document.querySelector('main')?.id;
      if (this.spa.details.pageStyle === LinkedIn.Style.ONE &&
          main === 'workspace') {
        this.logger.log('hybrid mode, reloading');
        document.location.reload();
      }

      this.logger.leaving(me);
    }

  }

  /**
   * Class for handling the Posts feed.
   *
   * @extends module:linkedin-tool~Page
   */
  class Feed extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        // eslint-disable-next-line prefer-regex-literals
        pathname: RegExp('^/(?:feed/foryou|sharing/compose)/?', 'u'),
        readySelector: LinkedIn.selectorIsPageReady,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get primary() {
      return this.#primaryScroller;
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get secondary() {
      if (!this.#secondaryScroller && this.primary.item) {
        this.#initSecondaryScroller();
      }

      return this.#secondaryScroller;
    }

    nextItem = new NH.nav.Shortcut(
      'j',
      'Next post',
      () => {
        this.primary.next();
      }
    );

    prevItem = new NH.nav.Shortcut(
      'k',
      'Previous post',
      () => {
        this.primary.prev();
      }
    );

    nextNestedItem = new NH.nav.Shortcut(
      'n',
      'Next comment',
      () => {
        this.secondary?.next();
      }
    );

    prevNestedItem = new NH.nav.Shortcut(
      'p',
      'Previous comment',
      () => {
        this.secondary?.prev();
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
      'Go to last item currently loaded',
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

    showComments = new NH.nav.Shortcut(
      'c',
      'Show comments',
      () => {  // eslint-disable-line max-lines-per-function
        let el = this.primary.item;
        // If current post style includes comment counts, bail if 0.
        const count = el?.querySelector('svg[id^="comment"] ~ div');
        if (count && !parseInt(count.innerText, 10)) {
          el = null;
        }

        if (el) {
          const main = document.querySelector('main');
          const scrollTop = main?.scrollTop;

          // The current UI (and it has changed), is that, the first time, it
          // not only opens the comments, but the comment input box as well,
          // moving focus to it.  This attempts to defeat that.
          const commentBoxSelector = '[id*="CommentBox"] [role="textbox"]';
          const defeatCommentBox = !el.querySelector(commentBoxSelector);

          /** Move focus from comment box back to current item. */
          const blurCommentBox = () => {
            if (document.activeElement.matches(commentBoxSelector)) {
              this.#lastScroller.focus();
              main.scrollTo({top: scrollTop});
            }
          };

          // Check for the "Load more" button first, otherwise we just keep
          // clicking on the first comment button which does nothing useful
          // after the first batch of comments is loaded.
          NH.web.clickElement(el, [
            // Load more comments
            `[${CKEY}*="LoadMoreComments"] [role="button"]`,
            // Inside post body
            'button:has(svg[id^="comment"])',
          ]);

          if (defeatCommentBox) {
            NH.web.waitForSelector(commentBoxSelector, 0, el)
              .then((box) => {
                const delay = 1000;
                box.addEventListener('focus', blurCommentBox);
                // Depending on the situation, focus could move multiple
                // times, so rather than making it a one-shot, remove it after
                // a bit.
                setTimeout(() => {
                  box.removeEventListener('focus', blurCommentBox);
                }, delay);
              });
          }

          // Move back after the post click handlers (triggered by the click
          // above), moved things around.
          main.scrollTo({top: scrollTop});
        }
      }
    );

    showMore = new NH.nav.Shortcut(
      'm',
      'Show more of current item',
      () => {
        const el = this.#lastScroller.item;
        NH.web.clickElement(el, ['[data-testid="expandable-text-button"]']);
      }
    );

    loadMorePosts = new NH.nav.Shortcut(
      'l',
      'Load more posts (if the <button>New Posts</button> button' +
        ' is available)',
      () => {
        const me = this.loadMorePosts.name;
        this.logger.entered(me);

        const posts = this.primary;
        let clicked = false;

        /** Trigger function for {@link NexusHoratio.web.otrot2}. */
        function trigger() {
          // The topButton only shows up when the web app detects new posts.
          const topButton = document.querySelector(
            'button:has([id^="arrow-up"])'
          );
          if (topButton?.checkVisibility()) {
            topButton.click();
            clicked = true;
          }
        }

        /** Action function for {@link NexusHoratio.web.otrot2}. */
        function action() {
          if (posts.item && clicked) {
            posts.first();
          }
        }

        const what = {
          name: `${this.id} ${me}`,
          base: document.querySelector(this.#selectorPrimaryContainer),
        };
        const how = {
          trigger: trigger,
          action: action,
          duration: 2000,
        };
        NH.web.otrot2(what, how);

        this.logger.leaving(me);
      }
    );

    viewReactions = new NH.nav.Shortcut(
      'v r',
      'View reactions on current item',
      () => {
        const el = this.#getItemStatusBar();
        NH.web.clickElement(el, ['a:has(> div > ul)']);
      }
    );

    openMeatballMenu = new NH.nav.Shortcut(
      '=',
      'Open closest <button>⋯</button> menu',
      () => {
        this.openCommonMenu(this.#getItemHeader());
      }
    );

    likeItem = new NH.nav.Shortcut(
      'L',
      'Like current item',
      () => {
        const el = this.#getItemFooter();
        NH.web.clickElement(el, [':has(> * > svg[id^="chevron-up"])']);
      }
    );

    commentOnItem = new NH.nav.Shortcut(
      'C',
      'Comment on current item',
      () => {
        const el = this.#getItemFooter();
        NH.web.clickElement(el, [
          // For post
          ':has(> * > svg[id^="comment"])',
          // For comment
          ':scope > div > button',
        ]);
      }
    );

    repost = new NH.nav.Shortcut(
      'R',
      'Repost current post',
      () => {
        const el = this.#getPrimaryFooter();
        NH.web.clickElement(el, [':has(> * > svg[id^="arrows-swap"])']);
      }
    );

    sendPost = new NH.nav.Shortcut(
      'S',
      'Send current post privately',
      () => {
        const el = this.#getPrimaryFooter();
        NH.web.clickElement(el, [':has(> * > svg[id^="paper-plane"])']);
      }
    );

    gotoShare = new NH.nav.Shortcut(
      'P',
      `Go to the share box to start a post or ${this.ctor.#tabSnippet} ` +
        'to the other creator options',
      () => {
        document
          .querySelector('#shareboxProfilePictureComponentRef ~ div > div')
          .focus();
      }
    );

    toggleItem = new NH.nav.Shortcut(
      'X',
      'Toggle hiding current item',
      async () => {
        const me = this.toggleItem.name;
        this.logger.entered(me);

        const el = this.#lastScroller.item;
        const postSelector = [
          // Visible
          ':has(> * > svg[id^="xmark"])',
          // Dismissed
          'button:has(> span > span)',
        ].join(',');

        /** Trigger function for {@link NexusHoratio.web.otrot}. */
        const trigger = () => {
          if (!NH.web.clickElement(el, [postSelector])) {
            this.activateMenuItem(el, [':has(>svg[id^="eye-slash-"])']);
          }
        };
        if (el) {
          const what = {
            name: `${this.id} ${me}`,
            base: el,
          };
          const how = {
            trigger: trigger,
            timeout: 3000,
          };
          try {
            await NH.web.otrot(what, how);
          } catch (e) {
            this.logger.log('caught:', e);
          }
          this.#lastScroller.item = el;
        }

        this.logger.leaving(me);
      }
    );

    nextItemPlus = new NH.nav.Shortcut(
      'J',
      'Toggle hiding current post, then next post',
      async () => {
        this.#returnToPrimary();
        await this.toggleItem();
        this.nextItem();
      }
    );

    nextItemPlus = new NH.nav.Shortcut(
      'K',
      'Toggle hiding current post, then previous post',
      async () => {
        this.#returnToPrimary();
        await this.toggleItem();
        this.prevItem();
      }
    );

    static #tabSnippet = VMKeyboardService.parseSeq('tab');

    #lastScroller
    #primaryScroller
    #secondaryScroller

    #selectorPrimaryContainer = `${LinkedIn.selectorIsPrimaryContent}` +
      ' [data-testid="mainFeed"]';

    // The "expanded" bit may be outdated with #426.
    #uidPrimaryRE =
    /^(?:expanded|collapsed|update-card-focus)?(?<body>.*)FeedType/u;

    #uidSecondaryRE =
    /^(?:replaceableComment_urn:li:comment:\()?(?<body>.*)\)/u;

    #initScrollers = () => {
      this.initNavbarAndFriendsStyleService();
      this.#initPrimaryScroller();
    }

    #initPrimaryScroller = () => {
      const what = {
        name: `${this.name} primary`,
        containerItems: [
          {
            container: this.#selectorPrimaryContainer,
            items: [
              // Regular items
              '[role="listitem"]',
              // Dismissed item placeholders
              `div[${CKEY}^="collapsed"]`,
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
        snapToTop: true,
        watchForClicks: false,
      };

      this.#primaryScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#primaryScroller);
      this.#primaryScroller.dispatcher
        .on('activated', this.#onPrimaryActivated)
        .on('changed', this.#onPrimaryChanged)
        .on('out-of-range', this.spa.details.focusOnSidebar);

      this.#lastScroller = this.#primaryScroller;
    }

    #initSecondaryScroller = () => {
      const what = {
        name: `${this.name} secondary`,
        base: this.primary.item,
        selectors: [
          [
            // Regular
            `[data-component-type] > div > div > [${CKEY}*=":comment:"]`,
          ].join(','),
        ],
      };

      const how = {
        uidCallback: this.#uniqueSecondaryIdentifier,
        classes: [
          LinkedIn.scrollerSecondaryClassName,
          this.scrollerClassName,
        ],
        autoActivate: true,
        snapToTop: false,
      };

      this.#secondaryScroller = new NH.nav.Scroller(what, how);
      this.#secondaryScroller.dispatcher
        .on('changed', this.#onSecondaryChanged)
        .on('out-of-range', this.#returnToPrimary);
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

      let content = '';
      const key = LinkedIn.ckeyIdentifier(element);
      const groups = this.#uidPrimaryRE.exec(key)?.groups;

      if (key) {
        content = key;
      }
      if (groups) {
        content = groups.body;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueSecondaryIdentifier = (scroller, element) => {
      const me = this.#uniqueSecondaryIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const key = LinkedIn.ckeyIdentifier(element);
      const groups = this.#uidSecondaryRE.exec(key)?.groups;

      if (key) {
        content = key;
      }
      if (groups) {
        content = groups.body;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    /**
     * @method
     * @returns {external:Element} Header container for current primary item.
     */
    #getPrimaryHeader = () => {
      const me = this.#getPrimaryHeader.name;
      this.logger.entered(me);

      const el = this.primary.item?.querySelector([
        // Regular
        'h2 + div',
        // Dismissed
        'div:has(+ hr)',
      ].join(','));

      this.logger.leaving(me, el);
      return el;
    }

    /**
     * @method
     * @returns {external:Element} Header container for current secondary
     * item.
     */
    #getSecondaryHeader = () => {
      const me = this.#getSecondaryHeader.name;
      this.logger.entered(me);

      const el = this.secondary?.item
        ?.querySelector('div:has(> div ~ button)');

      this.logger.leaving(me, el);
      return el;
    }

    /**
     * @method
     * @returns {external:Element} Header container for current item.
     */
    #getItemHeader = () => {
      const me = this.#getItemHeader.name;
      this.logger.entered(me);

      const el = this.#getSecondaryHeader() || this.#getPrimaryHeader();

      this.logger.leaving(me, el);
      return el;
    }

    /**
     * @method
     * @returns {external:Element} Footer container for current primary item.
     */
    #getPrimaryFooter = () => {
      const me = this.#getPrimaryFooter.name;
      this.logger.entered(me);

      const el = this.primary.item
        ?.querySelector('div:has(> h2) > div:last-of-type');

      this.logger.leaving(me, el);
      return el;
    }

    /**
     * @method
     * @returns {external:Element} Footer container for current secondary
     * item.
     */
    #getSecondaryFooter = () => {
      const me = this.#getSecondaryFooter.name;
      this.logger.entered(me);

      // Secondary Footer and StatusBar use the same query.
      const el = this.secondary?.item
        ?.querySelector('div:has(> hr)');

      this.logger.leaving(me, el);
      return el;
    }

    /**
     * @method
     * @returns {external:Element} Footer container for current item.
     */
    #getItemFooter = () => {
      const me = this.#getItemFooter.name;
      this.logger.entered(me);

      const el = this.#getSecondaryFooter() || this.#getPrimaryFooter();

      this.logger.leaving(me, el);
      return el;
    }

    /**
     * @method
     * @returns {external:Element} StatusBar container for current primary
     * item.
     */
    #getPrimaryStatusBar = () => {
      const me = this.#getPrimaryStatusBar.name;
      this.logger.entered(me);

      const el = this.primary.item
        ?.querySelector('div:has(> a [role="presentation"])');

      this.logger.leaving(me, el);
      return el;
    }

    /**
     * @method
     * @returns {external:Element} StatusBar container for current secondary
     * item.
     */
    #getSecondaryStatusBar = () => {
      const me = this.#getSecondaryStatusBar.name;
      this.logger.entered(me);

      // Secondary Footer and StatusBar use the same query.
      const el = this.secondary?.item
        ?.querySelector('div:has(> hr)');

      this.logger.leaving(me, el);
      return el;
    }

    /**
     * @method
     * @returns {external:Element} StatusBar container for current item.
     */
    #getItemStatusBar = () => {
      const me = this.#getItemStatusBar.name;
      this.logger.entered(me);

      const el = this.#getSecondaryStatusBar() || this.#getPrimaryStatusBar();

      this.logger.leaving(me, el);
      return el;
    }

    #onPrimaryActivated = () => {  // eslint-disable-line max-lines-per-function
      const me = this.#onPrimaryActivated.name;
      this.logger.entered(me);

      // Defeat LinkedIn's `focusin` listener on `#root`.
      //
      // It does annoying things like popping up menus.  They probably only
      // want it to happen when someone tabs onto elements, but it also
      // happens when mouse moves in/out of the browser and when LIT itself
      // navigates around, changing focus.  This particular element seems to
      // get replaced, so no current need to remove it.
      const el = document.querySelector(this.#selectorPrimaryContainer);
      el?.addEventListener('focusin', (evt) => {
        evt.stopPropagation();
      });

      /**
       * Wait for the item to be reloaded.
       *
       * @implements {NexusHoratio.web~Monitor}
       * @returns {NexusHoratio.web~Continuation} Indicate whether done
       * monitoring.
       */
      const monitor = () => {
        this.logger.log('monitor item classes:', this.primary.item.classList);
        return {
          done: !this.primary.item.classList.contains('has-occluded-height'),
        };
      };
      if (this.primary.item) {
        const what = {
          name: `${this.id} ${me}`,
          base: this.primary.item,
        };
        const how = {
          observeOptions: {
            attributeFilter: ['class'],
            attributes: true,
          },
          monitor: monitor,
          timeout: 5000,
        };
        NH.web.otmot(what, how)
          .finally(() => {
            this.primary.shine();
            this.primary.show();
          });
      }

      this.logger.leaving(me);
    }

    #onPrimaryChanged = () => {
      this.#resetSecondary();
      this.#lastScroller = this.primary;
    }

    #resetSecondary = () => {
      this.#secondaryScroller?.destroy();
      this.#secondaryScroller = null;
      this.secondary;
    }

    #onSecondaryChanged = () => {
      this.#lastScroller = this.secondary;
    }

    #returnToPrimary = () => {
      this.primary.item = this.primary.item;
    }

  }

  /**
   * Class for handling Suggestions for you: Post View
   *
   * @extends module:linkedin-tool~Page
   */
  class PostView extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        // eslint-disable-next-line prefer-regex-literals
        pathname: RegExp('^/(?:feed/update|posts)/.*', 'u'),
        readySelector: LinkedIn.pageReadySelector,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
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
    #uidCommentRE =
    /^(?:replaceableComment_urn:li:comment:\()?(?<body>.*)\)/u;

    #initScrollers = () => {
      this.initNavbarAndFriendsStyleService();
      this.#initPrimaryScroller();
    }

    #initPrimaryScroller = () => {
      const what = {
        name: `${this.name} primary`,
        containerItems: [
          {
            container: `${LinkedIn.selectorIsPrimaryContent}` +
              ' [data-component-type="LazyColumn"]',
            items: [
              // Post body
              '[id*="FEED_DETAIL"]',
              // Comments
              '[id^="replaceableComment_urn"]',
              // Reactions and comment order
              '[style="display:contents"] > *',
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
    #uniquePrimaryIdentifier = (scroller, element) => {  // eslint-disable-line max-statements
      const me = this.#uniquePrimaryIdentifier.name;
      this.logger.entered(me, element);

      let mode = '';
      let content = '';

      const post = element.matches('[id*="FEED_DETAIL"]');
      const facepile = element.querySelector(
        '[data-testid^="ReactionFacepileCollection"]'
      );
      const commentsOrder = element.querySelector('svg[id^="caret-down"]');
      const groups = this.#uidCommentRE.exec(element.id)?.groups;

      if (commentsOrder) {
        content = 'comments-order';
      }
      if (facepile) {
        content = 'facepile';
      }
      if (groups) {
        mode = 'urn';
        content = groups.body;
      }
      if (post) {
        content = 'post-body';
      }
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

  /**
   * Class for handling the My Network pages.
   *
   * This page takes 3-4 seconds to load every time.  Revisits are
   * likely to take a while.
   *
   * @extends module:linkedin-tool~Page
   */
  class MyNetwork extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        // eslint-disable-next-line prefer-regex-literals
        pathname: RegExp('^/mynetwork(?:/(?:grow/|catch-up/.*)|$)', 'u'),
        readySelector: LinkedIn.selectorIsPageReady,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
        .setNote('(Grow, Catch up)')
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get collections() {
      return this.#collectionScroller;
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get individuals() {
      if (!this.#individualScroller && this.collections.item) {
        this.#initIndividualScroller();
      }

      return this.#individualScroller;
    }

    nextCollection = new NH.nav.Shortcut(
      'j',
      'Next collection card',
      () => {
        this.collections.next();
      }
    );

    prevCollection = new NH.nav.Shortcut(
      'k',
      'Previous collection card',
      () => {
        this.collections.prev();
      }
    );

    nextIndividual = new NH.nav.Shortcut(
      'n',
      'Next individual item in collection',
      () => {
        this.individuals?.next();
      }
    );

    prevIndividual = new NH.nav.Shortcut(
      'p',
      'Previous individual item in collection',
      () => {
        this.individuals?.prev();
      }
    );

    firstItem = new NH.nav.Shortcut(
      '<',
      'Go to the first collection card or individual item',
      () => {
        this.#lastScroller.first();
      }
    );

    lastItem = new NH.nav.Shortcut(
      '>',
      'Go to the last collection card or individual item',
      () => {
        this.#lastScroller.last();
      }
    );

    focusBrowser = new NH.nav.Shortcut(
      'f',
      'Change browser focus to current card/item',
      () => {
        this.#lastScroller.focus();
      }
    );

    openMeatballMenu = new NH.nav.Shortcut(
      '=',
      'Open closest <button>⋯</button> menu',
      () => {
        this.openCommonMenu(this.#lastScroller?.item);
      }
    );

    tabList = new NH.nav.Shortcut(
      'l',
      'Focus on Manage invitations tab list',
      () => {
        const el = document.querySelector(
          `${MyNetwork.#tablistSelector} [aria-current]`
        );
        el.scrollIntoView(false);
        NH.web.focusOnElement(el);
      }
    );

    engageIndividual = new NH.nav.Shortcut(
      'E',
      'Engage the individual (Connect, Follow, Join, Message, etc)',
      () => {
        const el = this.individuals?.item;
        NH.web.clickElement(el, [
          // Connect
          ':has(> * > svg[id^="connect"])',
          // Withdraw pending
          ':has(> * > svg[id^="clock"])',
          // Follow
          ':has(> * > svg[id^="add-"])',
          // Unfollow
          ':has(> * > svg[id^="check"])',
          // Catch up Message
          ':has(> * > svg[id^="send"])',
        ]);
      }
    );

    likeItem = new NH.nav.Shortcut(
      'L',
      'Like current item',
      () => {
        const el = this.#lastScroller.item;
        NH.web.clickElement(el, [':has(> * > svg[id^="chevron-up"])']);
      }
    );

    commentOnItem = new NH.nav.Shortcut(
      'C',
      'Comment on current item',
      () => {
        const el = this.#lastScroller.item;
        NH.web.clickElement(el, [':has(> * > svg[id^="comment"])']);
      }
    );

    dismissIndividual = new NH.nav.Shortcut(
      'X',
      'Dismiss current item',
      () => {
        const el = this.individuals?.item;
        NH.web.clickElement(el, [
          // Most items
          ':has(> * > svg[id^="close"]',
        ]);
      }
    );

    static #tablistSelector = `${LinkedIn.selectorIsPrimaryContent} nav`;

    #collectionScroller
    #individualScroller
    #lastScroller

    #initScrollers = () => {
      this.initNavbarAndFriendsStyleService();
      this.#initCollectionScroller();
    }

    #initCollectionScroller = () => {
      const what = {
        name: `${this.name} cards`,
        containerItems: [
          {
            container: LinkedIn.selectorIsPrimaryContent,
            items: [
              // Most "Grow" cards
              ':scope > div > div > div > div > section',
              ':scope > div > div > div > div > div > section',
              // "Catch up"
              ':scope > div > div > section',
            ].join(','),
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueCollectionIdentifier,
        classes: [
          LinkedIn.scrollerPrimaryClassName,
          this.scrollerClassName,
        ],
        snapToTop: true,
      };

      this.#collectionScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#collectionScroller);
      this.#collectionScroller.dispatcher
        .on('changed', this.#onCollectionChanged)
        .on('out-of-range', this.spa.details.focusOnSidebar);

      this.#lastScroller = this.#collectionScroller;
    }

    #initIndividualScroller = () => {
      const what = {
        name: `${this.name} individual`,
        base: this.collections.item,
        selectors: [
          [
            // Carousel cards (different variations)
            '[data-testid="carousel-child-container"] > div > a',
            '[data-testid="carousel-child-container"] > div:has(> div)',
            // Most cards with followable entities in them
            '[role="listitem"]',
          ].join(','),
        ],
      };

      const how = {
        uidCallback: this.#uniqueIndividualsIdentifier,
        classes: [
          LinkedIn.scrollerSecondaryClassName,
          this.scrollerClassName,
        ],
        autoActivate: true,
        snapToTop: false,
      };

      this.#individualScroller = new NH.nav.Scroller(what, how);
      this.#individualScroller.dispatcher
        .on('changed', this.#onIndividualChanged)
        .on('focused', this.#onIndividualFocused)
        .on('out-of-range', this.#returnToCollection);
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueCollectionIdentifier = (scroller, element) => {
      const me = this.#uniqueCollectionIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const key = LinkedIn.ckeyIdentifier(element);
      const childKey = LinkedIn.ckeyIdentifier(
        element.querySelector(`[${CKEY}]`)
      );

      if (childKey) {
        content = childKey;
      }
      if (key) {
        content = key;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueIndividualsIdentifier = (scroller, element) => {
      const me = this.#uniqueIndividualsIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const key = LinkedIn.ckeyIdentifier(element);
      const childKey = LinkedIn.ckeyIdentifier(
        element.querySelector(`[${CKEY}]`)
      );

      if (childKey) {
        content = childKey;
      }
      if (key) {
        content = key;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    #onCollectionChanged = () => {
      this.#resetIndividuals();
      this.#lastScroller = this.collections;
    }

    #resetIndividuals = () => {
      this.#individualScroller?.destroy();
      this.#individualScroller = null;
      this.individuals;
    }

    #onIndividualChanged = () => {
      this.#lastScroller = this.individuals;
    }

    #onIndividualFocused = () => {
      this.collections.show();
    }

    #returnToCollection = () => {
      this.collections.item = this.collections.item;
    }

  }

  /**
   * Class for handling the Invitation Manager page.
   *
   * While this page does have multiple sections (Manage Invitations and
   * Suggestions for you), the latter is enclosed by the former.  There is no
   * way to highlight the former without including the latter.  So just treat
   * the page as one big long list.
   *
   * @extends module:linkedin-tool~Page
   */
  class InvitationManager extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        // eslint-disable-next-line prefer-regex-literals
        pathname: RegExp('^/mynetwork/invitation-manager/.*', 'u'),
        readySelector: LinkedIn.selectorIsPageReady,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get invites() {
      return this.#inviteScroller;
    }

    nextInvite = new NH.nav.Shortcut(
      'j',
      'Next invitation',
      () => {
        this.invites.next();
      }
    );

    prevInvite = new NH.nav.Shortcut(
      'k',
      'Previous invitation',
      () => {
        this.invites.prev();
      }
    );

    firstInvite = new NH.nav.Shortcut(
      '<',
      'Go to the first invitation',
      () => {
        this.invites.first();
      }
    );

    lastInvite = new NH.nav.Shortcut(
      '>',
      'Go to the last invitation',
      () => {
        this.invites.last();
      }
    );

    focusBrowser = new NH.nav.Shortcut(
      'f',
      'Change browser focus to current item',
      () => {
        this.invites.focus();
      }
    );

    showMore = new NH.nav.Shortcut(
      'm',
      'Show more of current invite',
      () => {
        const el = this.invites.item;
        NH.web.clickElement(el, ['button[data-testid]']);
      }
    );

    viewInviter = new NH.nav.Shortcut(
      'i',
      'View invite principal',
      () => {
        const el = this.invites.item;
        NH.web.clickElement(el, [
          // Most invites
          ':scope [role="listitem"] a:has(+ span)',
          // Suggestions for you
          'a',
        ]);
      }
    );

    viewTarget = new NH.nav.Shortcut(
      't',
      'View invitation target ' +
        '(may not be the same as inviter, e.g., Newsletter)',
      () => {
        const el = this.invites.item;
        if (el.tagName === 'A') {
          el.click();
        } else {
          NH.web.clickElement(el, [':scope [role="listitem"] > * > a']);
        }
      }
    );

    tabList = new NH.nav.Shortcut(
      'l',
      'Focus on Manage invitations tab list',
      () => {
        const el = document.querySelector('main nav [aria-current]');
        el.scrollIntoView(false);
        NH.web.focusOnElement(el);
      }
    );

    acceptInvite = new NH.nav.Shortcut(
      'A',
      'Accept invite',
      () => {
        const el = this.invites.item;
        NH.web.clickElement(el, ['[aria-label^="Accept"]']);
      }
    );

    ignoreInvite = new NH.nav.Shortcut(
      'I',
      'Ignore invite',
      () => {
        const el = this.invites.item;
        NH.web.clickElement(el, ['[aria-label^="Ignore"]']);
      }
    );

    connectSuggestion = new NH.nav.Shortcut(
      'C',
      'Connect with suggestion',
      () => {
        const el = this.invites.item;
        this.logger.log('el', el);
        NH.web.clickElement(el, ['[aria-label^="Invite"]']);
      }
    );

    messageInviter = new NH.nav.Shortcut(
      'M',
      'Message inviter',
      () => {
        const el = this.invites.item;
        NH.web.clickElement(el, ['a[href*="/compose/"]']);
      }
    );

    withDraw = new NH.nav.Shortcut(
      'W',
      'Withdraw invitation',
      () => {
        const el = this.invites.item;
        const rc = NH.web.clickElement(el, [
          // Suggestions for you
          '[aria-label^="Pending"]',
        ]);
        if (!rc) {
          // Sent tab
          const elements = Array.from(el?.querySelectorAll('a') || [])
            .filter(x => x.innerText === 'Withdraw');
          if (elements.length === NH.base.ONE_ITEM) {
            elements[0].click();
          }
        }
      }
    );

    dismissInvite = new NH.nav.Shortcut(
      'X',
      'Dismiss invitation (after accepting or ignoring)',
      () => {
        const el = this.invites.item;
        NH.web.clickElement(el, [':has(> * > svg[id^="close"]']);
      }
    );

    #inviteScroller

    #initScrollers = () => {
      this.initNavbarAndFriendsStyleService();
      this.#initInviteScroller();
    }

    #initInviteScroller = () => {
      const what = {
        name: `${this.name} cards`,
        containerItems: [
          {
            container: `${LinkedIn.selectorIsPrimaryContent}` +
            ' [data-testid="lazy-column"]',
            items: [
              // Standard invites
              `:scope > div[${CKEY}]`,
              // Suggestions for you (but not stuff on the Sent tab)
              ':scope > div > div > div > a:not(:has(> span))',
            ].join(','),
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueInvitationIdentifier,
        classes: [
          LinkedIn.scrollerPrimaryClassName,
          this.scrollerClassName,
        ],
        snapToTop: true,
      };

      this.#inviteScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#inviteScroller);
      this.#inviteScroller.dispatcher
        .on('out-of-range', this.spa.details.focusOnAside);
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueInvitationIdentifier = (scroller, element) => {
      const me = this.#uniqueInvitationIdentifier.name;
      this.logger.entered(me, element);

      const selector = 'a[href*="/in/"]';
      let content = '';
      const href = element.querySelector(selector)?.href;

      if (href) {
        content = new URL(href).pathname;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

  }

  /**
   * Class for handling the Manage Events page.
   *
   * @extends module:linkedin-tool~Page
   */
  class ManageEvents extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        pathname: '/mynetwork/network-manager/events/',
        readySelector: LinkedIn.selectorIsPageReady,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get cards() {
      return this.#cardsScroller;
    }

    nextCard = new NH.nav.Shortcut(
      'j',
      'Next card',
      () => {
        this.cards.next();
      }
    );

    prevCard = new NH.nav.Shortcut(
      'k',
      'Previous card',
      () => {
        this.cards.prev();
      }
    );

    firstItem = new NH.nav.Shortcut(
      '<',
      'Go to first card',
      () => {
        this.cards.first();
      }
    );

    lastItem = new NH.nav.Shortcut(
      '>',
      'Go to last card',
      () => {
        this.cards.last();
      }
    );

    focusBrowser = new NH.nav.Shortcut(
      'f',
      'Change browser focus to current item',
      () => {
        this.cards.focus();
      }
    );

    #cardsScroller

    #initScrollers = () => {
      this.initNavbarAndFriendsStyleService();
      this.#initCardsScroller();
    }

    #initCardsScroller = () => {
      const what = {
        name: `${this.name} cards`,
        containerItems: [
          {
            container: LinkedIn.selectorIsPrimaryContent,
            items: [
              // Create
              'div:has(> h2)',
              // Events
              '[data-testid="lazy-column"] > div > a',
            ].join(','),
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueCardsIdentifier,
        classes: [
          LinkedIn.scrollerPrimaryClassName,
          this.scrollerClassName,
        ],
        snapToTop: true,
      };

      this.#cardsScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#cardsScroller);
      this.#cardsScroller.dispatcher
        .on('out-of-range', this.spa.details.focusOnAside);
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueCardsIdentifier = (scroller, element) => {
      const me = this.#uniqueCardsIdentifier.name;
      this.logger.entered(me, element);

      let mode = '';
      let content = '';
      const href = element.href;
      const h2 = LinkedIn.h2(element);

      if (href) {
        mode = 'href';
        content = new URL(href).pathname;
      }
      if (h2) {
        mode = 'h2';
        content = h2;
      }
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

  /**
   * Class for handling the base Jobs page.
   *
   * This particular page requires a lot of careful monitoring.  Unlike other
   * pages, this one will destroy and recreate HTML elements, often with the
   * exact same content, every time something interesting happens.  Like
   * loading more sections or jobs, or toggling state of a job.
   *
   * @extends module:linkedin-tool~Page
   */
  class Jobs extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        pathname: '/jobs/',
        readySelector: LinkedIn.selectorIsPageReady,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get jobs() {
      if (!this.#jobScroller && this.sections.item) {
        this.#initJobScroller();
      }

      return this.#jobScroller;
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get sections() {
      return this.#sectionScroller;
    }

    nextSection = new NH.nav.Shortcut(
      'j',
      'Next section',
      () => {
        this.sections.next();
      }
    );

    prevSection = new NH.nav.Shortcut(
      'k',
      'Previous section',
      () => {
        this.sections.prev();
      }
    );

    nextJob = new NH.nav.Shortcut(
      'n',
      'Next job',
      () => {
        this.jobs?.next();
      }
    );

    prevJob = new NH.nav.Shortcut(
      'p',
      'Previous job',
      () => {
        this.jobs?.prev();
      }
    );

    firstItem = new NH.nav.Shortcut(
      '<',
      'Go to to first section or job',
      () => {
        this.#lastScroller.first();
      }
    );

    lastItem = new NH.nav.Shortcut(
      '>',
      'Go to last section or job currently loaded',
      () => {
        this.#lastScroller.last();
      }
    );

    focusBrowser = new NH.nav.Shortcut(
      'f',
      'Change browser focus to current section or job',
      () => {
        this.#lastScroller.focus();
      }
    );

    openMeatballMenu = new NH.nav.Shortcut(
      '=',
      'Open closest <button>⋯</button> menu',
      () => {
        this.openCommonMenu(this.jobs?.item);
      }
    );

    loadMoreSections = new NH.nav.Shortcut(
      'l',
      'Load more sections',
      () => {
        const base = document.querySelector(this.#sectionsContainer);
        NH.web.clickElement(base,
          [':scope > div:last-of-type > button']);
      }
    );

    toggleDismissJob = new NH.nav.Shortcut(
      'X',
      'Toggle dismissing job',
      () => {
        const el = this.jobs?.item;
        NH.web.clickElement(el, [
          ':has(> * > svg[id^="close"]',
          ':has(> * > svg[id^="undo-"]',
        ]);
      }
    );

    #jobScroller
    #lastScroller
    #sectionScroller
    #sectionsContainer = `${LinkedIn.selectorIsPrimaryContent}` +
      ' [data-testid="JobsHomeFeedModuleListCollection"]';

    #initScrollers = () => {
      this.initNavbarAndFriendsStyleService();
      this.#initSectionScroller();
    }

    #initSectionScroller = () => {
      const what = {
        name: `${this.name} sections`,
        containerItems: [
          {
            container: this.#sectionsContainer,
            items: [
              // First few sections
              `:scope > [${CKEY}^="JobsHomeATFModule"] > div > div`,
              // Everything else
              `:scope > div > div[${CKEY}]`,
            ].join(','),
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueSectionIdentifier,
        classes: [
          LinkedIn.scrollerPrimaryClassName,
          this.scrollerClassName,
        ],
        snapToTop: true,
      };

      this.#sectionScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#sectionScroller);
      this.#sectionScroller.dispatcher
        .on('changed', this.#onSectionChanged)
        .on('out-of-range', this.spa.details.focusOnSidebar);

      this.#lastScroller = this.#sectionScroller;
    }

    #initJobScroller = () => {
      const what = {
        name: `${this.name} entries`,
        base: this.sections.item,
        selectors: [
          [
            // Match your profile - Show all button
            ':scope > * > a',
            // Most job entries
            ':scope > * > * > a',
            // Random "See who's hiring" section
            `:scope div[${CKEY}]:has(> h2) > div`,
            // Carousels
            '[data-testid="carousel-child-container"] a',
            // Job collections tabs
            '[role="button"]',
            // Job collections entries
            `[${CKEY}^="JobsHomeModuleTabbed"] > * > a`,
            `[${CKEY}^="JobsHomeModuleTabbed"] > * > * > a`,
          ].join(','),
        ],
      };

      const how = {
        uidCallback: this.#uniqueJobIdentifier,
        classes: [
          LinkedIn.scrollerSecondaryClassName,
          this.scrollerClassName,
        ],
        autoActivate: true,
        snapToTop: false,
      };

      this.#jobScroller = new NH.nav.Scroller(what, how);
      this.#jobScroller.dispatcher
        .on('changed', this.#onJobChanged)
        .on('out-of-range', this.#returnToSection);
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueJobIdentifier = (scroller, element) => {
      const me = this.#uniqueJobIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const key = LinkedIn.ckeyIdentifier(element);

      if (key) {
        content = key;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueSectionIdentifier = (scroller, element) => {
      const me = this.#uniqueSectionIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const key = LinkedIn.ckeyIdentifier(element);

      if (key) {
        content = key;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    #resetJobs = () => {
      this.#jobScroller?.destroy();
      this.#jobScroller = null;
      this.jobs;
    }

    /**
     * Updates {@link Jobs} specific watcher data and removes the jobs
     * {@link NexusHoratio.nav.Scroller Scroller}.
     *
     * @method
     */
    #onSectionChanged = () => {
      this.#resetJobs();
      this.#lastScroller = this.sections;
    }

    /**
     * Reselects current section, triggering some actions as initial
     * selection.
     *
     * @method
     */
    #returnToSection = () => {
      this.sections.item = this.sections.item;
    }

    #onJobChanged = () => {
      this.#lastScroller = this.jobs;
    }

  }

  /**
   * Class for handling Jobs collections pages.
   *
   * @extends module:linkedin-tool~Page
   */
  class JobsCollections extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        // eslint-disable-next-line prefer-regex-literals
        pathname: RegExp('^/jobs/(?:collections|search)/.*', 'u'),
        readySelector: LinkedIn.selectorIsPageReady,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.ONE);

      this.addService(VMKeyboardService)
        .setNote('(various listings)')
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get cards() {
      return this.#cardsScroller;
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get details() {
      return this.#detailsScroller;
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get paginator() {
      return this.#paginationScroller;
    }

    nextJob = new NH.nav.Shortcut(
      'j',
      'Next job card',
      () => {
        this.cards.next();
      }
    );

    prevJob = new NH.nav.Shortcut(
      'k',
      'Previous job card',
      () => {
        this.cards.prev();
      }
    );

    nextDetail = new NH.nav.Shortcut(
      'n',
      'Next job detail',
      () => {
        this.details.next();
      }
    );

    prevDetail = new NH.nav.Shortcut(
      'p',
      'Previous job detail',
      () => {
        this.details.prev();
      }
    );

    nextResultsPage = new NH.nav.Shortcut(
      'N',
      'Next results page',
      () => {
        this.paginator.next();
      }
    );

    prevResultsPage = new NH.nav.Shortcut(
      'P',
      'Previous results page',
      () => {
        this.paginator.prev();
      }
    );

    firstItem = new NH.nav.Shortcut(
      '<',
      'Go to first job or results page',
      () => {
        this.#lastScroller.first();
      }
    );

    lastItem = new NH.nav.Shortcut(
      '>',
      'Go to last job currently loaded or results page',
      () => {
        this.#lastScroller.last();
      }
    );

    focusBrowser = new NH.nav.Shortcut(
      'f',
      'Move browser focus to most recently selected item',
      () => {
        this.#lastScroller.focus();
      }
    );

    detailsPane = new NH.nav.Shortcut(
      'd',
      'Move browser focus to the details pane',
      () => {
        NH.web.focusOnTree(document.querySelector(
          'div.jobs-details__main-content'
        ));
      }
    );

    tabList = new NH.nav.Shortcut(
      'l',
      'Focus on discovery tab list (has native scrolling using arrows)',
      () => {
        const el = document.querySelector(
          '.jobs-search-discovery-tabs nav [aria-current="true"]'
        );
        el.focus();
      }
    );

    openShareMenu = new NH.nav.Shortcut(
      's',
      'Open share menu',
      () => {
        NH.web.clickElement(document, ['.social-share button']);
      }
    );

    openMeatballMenu = new NH.nav.Shortcut(
      '=',
      'Open the <button>⋯</button> menu',
      () => {
        // XXX: There are TWO buttons.  The *second* one is hidden until the
        // user scrolls down.  This always triggers the first one.
        NH.web.clickElement(document, ['.jobs-options button']);
      }
    );

    applyToJob = new NH.nav.Shortcut(
      'A',
      'Apply to job (or previous application)',
      () => {
        NH.web.clickElement(document, [
          // Apply and Easy Apply buttons
          '#jobs-apply-button-id',
          // See application link
          'a[href^="/jobs/tracker"]',
        ]);
      }
    );

    toggleSaveJob = new NH.nav.Shortcut(
      'S',
      'Toggle saving job',
      () => {
        // XXX: There are TWO buttons.  The *first* one is hidden until the
        // user scrolls down.  This always triggers the first one.
        NH.web.clickElement(document, ['button.jobs-save-button']);
      }
    );

    toggleDismissJob = new NH.nav.Shortcut(
      'X',
      'Toggle dismissing job, if available',
      () => {
        NH.web.clickElement(this.cards.item, ['button']);
      }
    );

    nextJobPlus = new NH.nav.Shortcut(
      'J',
      'Toggle dismissing then next job card',
      () => {
        this.toggleDismissJob();
        this.nextJob();
      }
    );

    prevJobPlus = new NH.nav.Shortcut(
      'K',
      'Toggle dismissing then previous job card',
      () => {
        this.toggleDismissJob();
        this.prevJob();
      }
    );

    toggleFollowCompany = new NH.nav.Shortcut(
      'F',
      'Toggle following company',
      () => {
        NH.web.clickElement(document, ['button.follow']);
      }
    );

    toggleAlert = new NH.nav.Shortcut(
      'L',
      'Toggle the job search aLert, if available',
      () => {
        NH.web.clickElement(document,
          ['main .jobs-search-create-alert__artdeco-toggle']);
      }
    );

    #cardsScroller
    #detailsContainerClassName
    #detailsScroller
    #lastScroller
    #paginationScroller
    #uidDetailsClassRE = /^(?:job-details|jobs)-(?<class>[^_]*)__/u;

    #initScrollers = () => {
      this.#initScrollerStyleService();
      this.#initCardsScroller();
      this.#initPaginationScroller();
      this.#initDetailsScroller();
    }

    #initScrollerStyleService = () => {
      this.#detailsContainerClassName = this.cssClassName(
        ['details', 'container']
      );
      const styleConfig = {
        className: this.#detailsContainerClassName,
        finder: this.#detailsFinder,
        elementsProcessor: this.#detailsElementsProcessor,
        events: ['transitionend'],
      };
      this.addService(NH.web.StyleService, styleConfig);
    }

    #initCardsScroller = () => {
      const what = {
        name: `${this.name} cards`,
        containerItems: [
          {
            container: 'div.scaffold-layout__list > div > ul',
            // This selector is also used in #onCardActivate.
            items: ':scope > li',
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueJobIdentifier,
        classes: [LinkedIn.scrollerPrimaryClassName],
        snapToTop: true,
      };

      this.#cardsScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#cardsScroller);
      this.#cardsScroller.dispatcher
        .on('activated', this.#onCardsActivated)
        .on('changed', this.#onCardsChanged);

      this.#lastScroller = this.#cardsScroller;
    }

    #initPaginationScroller = () => {
      const what = {
        name: `${this.name} pagination`,
        containerItems: [
          {
            container: 'div.jobs-search-results-list__pagination > ul',
            // This selector is also used in #onPaginationActivate.
            items: ':scope > li > button',
          },
        ],
      };

      const how = {
        uidCallback: this.#uniquePaginationIdentifier,
        classes: [LinkedIn.scrollerSecondaryClassName],
        snapToTop: false,
        containerTimeout: 1000,
        observeAttributes: true,
      };

      this.#paginationScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#paginationScroller);
      this.#paginationScroller.dispatcher
        .on('activated', this.#onPaginationActivated)
        .on('changed', this.#onPaginationChanged);
    }

    #initDetailsScroller = () => {
      const what = {
        name: `${this.name} details`,
        containerItems: [
          {
            container: 'div.jobs-details__main-content',
            items: ':scope > div, :scope > section',
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueDetailsIdentifier,
        classes: [LinkedIn.scrollerSecondaryClassName],
        snapToTop: true,
      };

      this.#detailsScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#detailsScroller);
      this.#detailsScroller.dispatcher
        .on('changed', this.#onDetailsChanged);
    }

    /**
     * @method
     * @implements {NexusHoratio.web.StyleService~ElementsProcessor}
     * @param {NexusHoratio.web.StyleService~ElementMap} elements - Elements
     * to examine.
     * @returns {NexusHoratio.web.StyleService~StyleProperties} Style
     * properties for to contribute.
     */
    #detailsElementsProcessor = (elements) => {
      const me = this.#detailsElementsProcessor.name;
      this.logger.entered(me, elements);

      let height = 0;
      let padding = '0px';
      const properties = new Map();

      for (const [key, value] of elements.entries()) {
        switch (key) {
          case 'container':
            if (value) {
              value.classList.add(this.#detailsContainerClassName);
              padding = getComputedStyle(value).paddingTop;
            }
            break;
          case 'header':
            if (value) {
              const header = getComputedStyle(value);
              if (header.visibility === 'visible') {
                height = value.offsetHeight;
              }
            }
            break;
          default:
            NH.base.issues.post(
              this.name, me, 'Unsupported element key:', key
            );
        }
      }

      properties.set('scroll-padding-top', `calc(${padding} + ${height}px)`);

      this.logger.leaving(me, properties);
      return properties;
    }

    /**
     * @method
     * @implements {NexusHoratio.web.StyleService~Finder}
     * @returns {NexusHoratio.web.StyleService~ElementMap} Elements to
     * monitor.
     */
    #detailsFinder = () => {
      const me = this.#detailsFinder.name;
      this.logger.entered(me);

      const elements = new Map();

      elements.set('container', document.querySelector(
        '.jobs-search__job-details--wrapper'
      ));
      elements.set('header', document.querySelector(
        '.job-details-jobs-unified-top-card__sticky-header'
      ));

      this.logger.leaving(me, elements);
      return elements;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueDetailsIdentifier = (scroller, element) => {
      const me = this.#uniqueDetailsIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const id = element.id;
      const nestedId = element.querySelector(
        '[id]:not([id^="ember"]):not([id^="artdeco"])'
      )?.id;
      const h2 = LinkedIn.h2(element);
      const classes = new Set(
        element.querySelectorAll('*:not(h2,svg)')
          .values()
          .map(x => [...x.classList])
          .toArray()
          .flat()
          .sort()
      );
      const klass = new Set(
        classes
          .values()
          .map(x => this.#uidDetailsClassRE.exec(x)?.groups.class)
          .filter(x => x)
      )
        .values()
        .toArray()
        .sort()
        .join('-_-');

      if (h2) {
        content = h2;
      }
      if (klass) {
        content = klass;
      }
      if (nestedId) {
        content = nestedId;
      }
      if (id) {
        content = id;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueJobIdentifier = (scroller, element) => {
      const me = this.#uniqueJobIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const jobId = element.dataset.occludableJobId;

      if (jobId) {
        content = jobId;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniquePaginationIdentifier = (scroller, element) => {
      const me = this.#uniquePaginationIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const label = element.getAttribute('aria-label');

      if (label) {
        content = label;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    #onCardsActivated = async () => {
      const me = this.#onCardsActivated.name;
      this.logger.entered(me);

      const params = new URL(document.location).searchParams;
      const jobId = params.get('currentJobId');
      this.logger.log('Looking for job card for', jobId);

      // Wait some amount of time for a job card to show up, if it ever does.
      // Annoyingly enough, the selection of jobs that shows up on a reload
      // may not include one for the current URL.  Even if the user arrived at
      // the URL moments ago.

      try {
        const timeout = 2000;
        const item = await NH.web.waitForSelector(
          `li[data-occludable-job-id="${jobId}"]`,
          timeout
        );
        this.logger.log('Found', item);
        this.cards.gotoUid(this.#uniqueJobIdentifier(item));
        this.logger.log('and went to it');
      } catch (e) {
        this.logger.log('Job card matching URL not found, staying put');
      }

      this.logger.leaving(me);
    }

    #onCardsChanged = () => {
      NH.web.clickElement(this.cards.item, ['div[data-job-id]']);
      this.details.first();
      this.#lastScroller = this.cards;
    }

    #onPaginationActivated = async () => {
      const me = this.#onPaginationActivated.name;
      this.logger.entered(me);

      try {
        const timeout = 2000;
        const item = await NH.web.waitForSelector(
          'div.jobs-search-results-list__pagination > ul [aria-current]',
          timeout
        );
        this.paginator.goto(item);
      } catch (e) {
        this.logger.log('Results paginator not found, staying put');
      }

      this.logger.leaving(me);
    }

    #onPaginationChanged = () => {
      this.#lastScroller = this.paginator;
    }

    #onDetailsChanged = () => {
      this.#lastScroller = this.details;
    }

  }

  /**
   * Class for handling views a specific job.
   *
   * @extends module:linkedin-tool~Page
   */
  class JobView extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        // eslint-disable-next-line prefer-regex-literals
        pathname: RegExp('^/jobs/view/\\d+.*', 'u'),
        readySelector: '[id^="gear"]',
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get cards() {
      return this.#cardScroller;
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get entries() {
      if (!this.#entryScroller && this.cards.item) {
        this.#initEntryScroller();
      }

      return this.#entryScroller;
    }

    nextCard = new NH.nav.Shortcut(
      'j',
      'Next card',
      () => {
        this.cards.next();
      }
    );

    prevCard = new NH.nav.Shortcut(
      'k',
      'Previous card',
      () => {
        this.cards.prev();
      }
    );

    nextEntry = new NH.nav.Shortcut(
      'n',
      'Next entry in a section',
      () => {
        this.entries?.next();
      }
    );

    prevEntry = new NH.nav.Shortcut(
      'p',
      'Previous entry in a section',
      () => {
        this.entries?.prev();
      }
    );

    firstItem = new NH.nav.Shortcut(
      '<',
      'Go to the first item',
      () => {
        this.#lastScroller.first();
      }
    );

    lastItem = new NH.nav.Shortcut(
      '>',
      'Go to the last item',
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

    showMore = new NH.nav.Shortcut(
      'm',
      'Show more of current item',
      () => {
        const el = this.#lastScroller.item;
        if (el) {
          NH.web.clickElement(el, ['[data-testid="expandable-text-button"]']);
        }
      }
    );

    applyToJob = new NH.nav.Shortcut(
      'A',
      'Apply to job',
      () => {
        const el = document.querySelector(this.#jobCardSelector);
        NH.web.clickElement(el, [
          // Matches both "link-external" and "linkedin-bug" icons
          '[aria-label]:has(> * > svg[id^="link"])',
        ]);
      }
    );

    toggleFollowCompany = new NH.nav.Shortcut(
      'F', 'Toggle following company', () => {
        // The anchor below is the link to the company in "About the company"
        NH.web.clickElement(document, [
          // Follow
          'a + :has(> * > svg[id^="add-"])',
          // Unfollow
          'a + :has(> * > svg[id^="check-"])',
        ]);
      }
    );

    toggleAlert = new NH.nav.Shortcut(
      'L',
      'Toggle the similar job search aLert',
      () => {
        NH.web.clickElement(document, ['[role="switch"]']);
      }
    );

    toggleSaveJob = new NH.nav.Shortcut(
      'S',
      'Toggle saving job',
      () => {
        const el = document.querySelector(this.#jobCardSelector);
        NH.web.clickElement(el, [
          // Fragile, as currently only button in the card without an icon.
          'button:not(:has(svg))',
        ]);
      }
    );

    #cardScroller
    #cardsContainer = `${LinkedIn.selectorIsPrimaryContent}` +
      ' [data-testid="lazy-column"]';

    #entryScroller
    #jobCardSelector = `${this.#cardsContainer} > div:first-child`;
    #lastScroller

    #initScrollers = () => {
      this.initNavbarAndFriendsStyleService();
      this.#initCardsScroller();
    }

    #initCardsScroller = () => {
      const what = {
        name: `${this.name} cards`,
        containerItems: [
          {
            container: this.#cardsContainer,
            items: [
              // Main content
              ':scope > :first-child',
              // Rest
              ':scope > :not(:first-child) > *',
            ].join(','),
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueCardIdentifier,
        classes: [
          LinkedIn.scrollerPrimaryClassName,
          this.scrollerClassName,
        ],
        snapToTop: true,
      };

      this.#cardScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#cardScroller);
      this.#cardScroller.dispatcher
        .on('changed', this.#onCardChanged);

      this.#lastScroller = this.#cardScroller;
    }

    #initEntryScroller = () => {
      const what = {
        name: `${this.name} entries`,
        base: this.cards.item,
        selectors: [
          // More jobs - Matches grid and footer
          `:scope[${CKEY}^="JobDetailsSimilarJobsSlot"] a`,
        ],
      };

      const how = {
        uidCallback: this.#uniqueEntryIdentifier,
        classes: [
          LinkedIn.scrollerSecondaryClassName,
          this.scrollerClassName,
        ],
        autoActivate: true,
        snapToTop: false,
      };

      this.#entryScroller = new NH.nav.Scroller(what, how);
      this.#entryScroller.dispatcher
        .on('changed', this.#onEntryChanged)
        .on('out-of-range', this.#returnToCard);
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueCardIdentifier = (scroller, element) => {
      const me = this.#uniqueCardIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const key = LinkedIn.ckeyIdentifier(element);
      const label = element
        .querySelector('[aria-label]')
        ?.getAttribute('aria-label');
      const h2 = LinkedIn.h2(element);

      if (h2) {
        content = h2;
      }
      if (label) {
        content = label;
      }
      if (key) {
        content = key;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueEntryIdentifier = (scroller, element) => {
      const me = this.#uniqueEntryIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const href = element.href;

      if (href) {
        content = new URL(href).searchParams.get('currentJobId');
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    #onCardChanged = () => {
      this.#resetEntries();
      this.#lastScroller = this.cards;
    }

    #resetEntries = () => {
      this.#entryScroller?.destroy();
      this.#entryScroller = null;
      this.entries;
    }

    #onEntryChanged = () => {
      this.#lastScroller = this.entries;
    }

    #returnToCard = () => {
      this.cards.item = this.cards.item;
    }

  }

  /**
   * Class for handling the Job tracker page.
   *
   * @extends module:linkedin-tool~Page
   */
  class JobTracker extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        name: 'Job tracker',
        pathname: '/jobs-tracker/',
        readySelector: 'button svg[id^="arrow-left"]',
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
        .setShortName(this.name)
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get jobs() {
      return this.#jobsScroller;
    }

    nextCollection = new NH.nav.Shortcut(
      'j',
      'Next job',
      () => {
        this.jobs.next();
      }
    );

    prevCollection = new NH.nav.Shortcut(
      'k',
      'Previous job',
      () => {
        this.jobs.prev();
      }
    );

    firstItem = new NH.nav.Shortcut(
      '<',
      'Go to the first job',
      () => {
        this.#lastScroller.first();
      }
    );

    lastItem = new NH.nav.Shortcut(
      '>',
      'Go to the last job',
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

    openMeatballMenu = new NH.nav.Shortcut(
      '=',
      'Open closest <button>⋯</button> menu',
      () => {
        this.openCommonMenu(this.#lastScroller?.item);
      }
    );

    openConnections = new NH.nav.Shortcut(
      'c',
      'View connections (if available)',
      () => {
        NH.web.clickElement(
          this.jobs.item, [':scope > div > div > div > div > a']
        );
      }
    );

    openNote = new NH.nav.Shortcut(
      'n',
      'Add/edit item note',
      () => {
        const el = this.jobs.item;
        if (!NH.web.clickElement(el, ['a:has(svg[id^="plus-"]'])) {
          this.activateMenuItem(el, [':has(>svg[id^="pencil-"])']);
        }
      }
    );

    clickYes = new NH.nav.Shortcut(
      'Y',
      'Click <button>Yes</button> (if available)',
      () => {
        // Y/N have similar selectors.
        NH.web.clickElement(
          this.jobs.item, [':has(> button + button) > button']
        );
      }
    );

    clickNo = new NH.nav.Shortcut(
      'N',
      'Click <button>No</button> (if available)',
      () => {
        // Y/N have similar selectors.
        NH.web.clickElement(
          this.jobs.item, [':has(> button + button) > button + button']
        );
      }
    );

    #jobsScroller
    #lastScroller

    #initScrollers = () => {
      this.#initJobsScroller();
    }

    #initJobsScroller = () => {
      const what = {
        name: `${this.name} jobs`,
        containerItems: [
          {
            container: `${LinkedIn.selectorIsPrimaryContent} [${CKEY}]`,
            items: [
              // Tablist
              ':scope > div > div > div > div > div:has([role="button"])',
              // Table entries
              ':scope > div > div > div > div > div > div' +
                ':has(> div > div > div > div > input[type="checkbox"])',
            ].join(','),
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueJobsIdentifier,
        classes: [
          LinkedIn.scrollerPrimaryClassName,
          this.scrollerClassName,
        ],
        snapToTop: true,
      };

      this.#jobsScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#jobsScroller);
      this.#jobsScroller.dispatcher
        .on('changed', this.#onJobsChanged)
        .on('focused', this.#onJobsFocused);

      this.#lastScroller = this.#jobsScroller;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueJobsIdentifier = (scroller, element) => {
      const me = this.#uniqueJobsIdentifier.name;
      this.logger.entered(me, element);

      let content = '';

      const inputs = element.querySelectorAll('input').length;
      const href = element.querySelector('a[href*="/jobs/view"]')?.href;

      if (inputs > 1) {
        content = 'tablist';
      }
      if (href) {
        content = new URL(href).pathname;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    #onJobsChanged = () => {
      this.#lastScroller = this.jobs;
    }

    #onJobsFocused = () => {
      if (this.jobs.itemUid === 'tablist') {
        this.jobs.item.querySelector('input:checked')
          .focus();
      }
    }

  }

  /**
   * Class for handling the Messaging page.
   *
   * @extends module:linkedin-tool~Page
   */
  class Messaging extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        // eslint-disable-next-line prefer-regex-literals
        pathname: RegExp('^/messaging/.*', 'u'),
        readySelector: LinkedIn.selectorIsPageReady,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.ONE);

      this.addService(VMKeyboardService)
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get convoCards() {
      return this.#convoCardScroller;
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get messages() {
      if (!this.#messageScroller && this.convoCards.item) {
        this.#initMessageScroller();
      }

      return this.#messageScroller;
    }

    nextConvo = new NH.nav.Shortcut(
      'j',
      'Next conversation card',
      () => {
        this.convoCards.next();
      }
    );

    prevConvo = new NH.nav.Shortcut(
      'k',
      'Previous conversation card',
      () => {
        this.convoCards.prev();
      }
    );

    nextMessage = new NH.nav.Shortcut(
      'n',
      'Next message in conversation',
      () => {
        this.messages.next();
      }
    );

    prevMessage = new NH.nav.Shortcut(
      'p',
      'Previous message in conversation',
      () => {
        this.messages.prev();
      }
    );

    firstItem = new NH.nav.Shortcut(
      '<',
      'First conversation card or message',
      () => {
        this.#lastScroller.first();
      }
    );

    lastItem = new NH.nav.Shortcut(
      '>',
      'Last conversation card or message',
      () => {
        this.#lastScroller.last();
      }
    );

    focusBrowser = new NH.nav.Shortcut(
      'f',
      'Move browser focus to most recently selected item',
      () => {
        this.#lastScroller.focus();
      }
    );

    loadMoreConversations = new NH.nav.Shortcut(
      'l',
      'Load more conversations',
      () => {
        const me = this.loadMoreConversations.name;
        this.logger.entered(me);

        // This button has no distinguishing features, but seems to be the
        // last item in this list, and only one immediately a list item.
        NH.web.clickElement(document,
          [`${this.#convoCardsList} > li > button`]);

        this.logger.leaving(me);
      }
    );

    messageFilters = new NH.nav.Shortcut(
      'm',
      'Go to messaging filters',
      () => {
        const me = this.messageFilters.name;
        this.logger.entered(me);

        NH.web.focusOnElement(document.querySelector(
          `${Messaging.#messagingFilterSelector} button`
        ));

        this.logger.leaving(me);
      }
    );

    searchMessages = new NH.nav.Shortcut(
      's',
      'Go to Search messages',
      () => {
        const me = this.searchMessages.name;
        this.logger.entered(me);

        NH.web.focusOnElement(
          document.querySelector('#search-conversations')
        );

        this.logger.leaving(me);
      }
    );

    openMeatballMenu = new NH.nav.Shortcut(
      '=',
      'Open closest <button>⋯</button> menu (tricky, ' +
        'as there are many buttons to choose from)',
      () => {
        const me = this.openMeatballMenu.name;
        this.logger.entered(me, this.#lastScroller);

        if (this.convoCards.item.contains(document.activeElement) ||
            this.messages.item?.contains(document.activeElement)) {
          let buttons = null;
          if (this.#lastScroller === this.convoCards) {
            buttons = this.convoCards.item.querySelectorAll('button');
            if (buttons.length === NH.base.ONE_ITEM) {
              buttons[0].click();
            } else {
              NH.base.issues.post(
                'Current conversation card does not have only one button',
                this.convoCards.item.outerHTML
              );
            }
          } else {
            this.logger.log('Using messages', this.messages.item);
            buttons = document.querySelectorAll(
              'div.msg-title-bar button.msg-thread-actions__control'
            );
            if (buttons.length === NH.base.ONE_ITEM) {
              buttons[0].click();
            } else {
              const msgs = Array.from(buttons)
                .map(x => x.outerHTML);
              NH.base.issues.post(
                'The message title bar did not have exactly one button ' +
                  'matching the search criteria',
                ...msgs
              );
            }
          }
        } else {
          this.#clickClosestMenuButton();
        }
        this.logger.leaving(me);
      }
    );

    messageBox = new NH.nav.Shortcut(
      'M',
      'Go to the <i>Write a message</i> box',
      () => {
        NH.web.clickElement(document, [Messaging.#messageBoxSelector]);
      }
    );

    newMessage = new NH.nav.Shortcut(
      'N',
      'Compose a new message',
      () => {
        const me = this.newMessage.name;
        this.logger.entered(me);

        // Composing a new message changes the URL, triggering page
        // activation, which immediately refocuses on the current
        // conversation.  Setting it to `null` does lose are spot in the
        // Scroller, but then at least the feature works.
        this.convoCards.item = null;
        NH.web.clickElement(document,
          ['#messaging :has(> svg[data-test-icon^="compose"])']);

        this.logger.leaving(me);
      }
    );

    toggleStar = new NH.nav.Shortcut(
      'S',
      'Toggle star on the current conversation',
      () => {
        NH.web.clickElement(document, ['button.msg-thread__star-icon']);
      }
    );

    static #messageBoxSelector = `${LinkedIn.selectorIsPrimaryContent}` +
      ' div.msg-form__contenteditable';

    static #messagingFilterSelector =
      '.msg-cross-pillar-inbox-filters-v3__container';

    static #messagingOptionsSelector =
      'button[aria-label="See more messaging options"]';

    static #sendToggleSelector = 'button.msg-form__send-toggle';

    #activator
    #convoCardScroller
    #convoCardsList = `${LinkedIn.selectorIsPrimaryContent}` +
      ' ul.msg-conversations-container__conversations-list';

    #lastScroller
    #messageScroller

    #initScrollers = () => {
      this.#initCardsScroller();
    }

    #initCardsScroller = () => {
      const what = {
        name: `${this.name} conversations`,
        containerItems: [
          {
            container: this.#convoCardsList,
            items: ':scope > li.msg-conversations-container__pillar',
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueConvoCardsIdentifier,
        classes: [LinkedIn.scrollerPrimaryClassName],
        snapToTop: true,
      };

      this.#convoCardScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#convoCardScroller);
      this.#convoCardScroller.dispatcher
        .on('activated', this.#onConvoCardActivated)
        .on('changed', this.#onConvoCardChanged);
    }

    #initMessageScroller = () => {
      const what = {
        name: `${this.name} messages`,
        containerItems: [
          {
            container: 'ul.msg-s-message-list-content',
            items: ':scope' +
              ' > li.msg-s-message-list__event > div[data-event-urn]',
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueMessageIdentifier,
        classes: [LinkedIn.scrollerSecondaryClassName],
        autoActivate: true,
        snapToTop: false,
      };

      this.#messageScroller = new NH.nav.Scroller(what, how);
      this.#messageScroller.dispatcher
        .on('changed', this.#onMessageChanged);
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueConvoCardsIdentifier = (scroller, element) => {
      const me = this.#uniqueConvoCardsIdentifier.name;
      this.logger.entered(me, element);

      // XXX: As of 2026-04-14, there are no distinguishing features in the
      // cards.  Unlike the similar UI for JobsCollections, there is no easy
      // mapping between the URL and the card.  The img.src looks interesting,
      // but not really.  It is possible to have multiple cards for the
      // person, making using the URL unsuitable.  And some folks do not have
      // photos, so get the same placeholder data: scheme.
      const content = scroller.defaultUid(element);

      this.logger.leaving(me);
      return content;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueMessageIdentifier = (scroller, element) => {
      const me = this.#uniqueMessageIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const urn = element.dataset.eventUrn;

      if (urn) {
        content = urn;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    /**
     * @typedef {object} Point
     * @memberof module:linkedin-tool~Messaging~
     * @property {number} x - Horizontal location in pixels.
     * @property {number} y - Vertical location in pixels.
     * @property {external:Element} element - Associated element.
     */

    /**
     * @method
     * @param {external:Element} element - Element to examine.
     * @returns {module:linkedin-tool~Messaging~Point} Center of the element.
     */
    #centerOfElement = (element) => {
      const TWO = 2;

      const center = {
        x: 0,
        y: 0,
        element: element,
      };
      if (element) {
        const bbox = element.getBoundingClientRect();
        this.logger.log('bbox:', bbox);
        center.x = (bbox.left + bbox.right) / TWO;
        center.y = (bbox.top + bbox.bottom) / TWO;
      }
      return center;
    }

    #clickClosestMenuButton = () => {
      // Two more buttons to choose from.  There are two ways of calculating
      // the distance from the activeElement to the buttons: Path in the DOM
      // tree or geometry.  Considering the buttons are fixed, I suspect
      // geometry is probably easier than trying to find the common ancestors.
      const messagingOptions = document.querySelector(
        Messaging.#messagingOptionsSelector
      );
      if (!messagingOptions) {
        NH.base.issues.post(
          'Unable to find the messaging options button.',
          'Selector used:',
          Messaging.#messagingOptionsSelector
        );
      }

      const sendToggle = document.querySelector(
        Messaging.#sendToggleSelector
      );
      if (!sendToggle) {
        NH.base.issues.post(
          'Unable to find the messaging send toggle button',
          'Selector used:',
          Messaging.#sendToggleSelector
        );
      }
      const activeCenter = this.#centerOfElement(document.activeElement);
      const optionsCenter = this.#centerOfElement(messagingOptions);
      const toggleCenter = this.#centerOfElement(sendToggle);
      optionsCenter.distance = this.#distanceBetweenPoints(
        activeCenter, optionsCenter
      );
      toggleCenter.distance = this.#distanceBetweenPoints(
        activeCenter, toggleCenter
      );
      const centers = [optionsCenter, toggleCenter];
      centers.sort((a, b) => a.distance - b.distance);
      centers[0].element.click();
    }

    /**
     * @method
     * @param {module:linkedin-tool~Messaging~Point} one - First point.
     * @param {module:linkedin-tool~Messaging~Point} two - Second point.
     * @returns {number} Distance between the points in pixels.
     */
    #distanceBetweenPoints = (one, two) => {
      const me = this.#distanceBetweenPoints.name;
      this.logger.entered(me, one, two);

      const xd = one.x - two.x;
      const yd = one.y - two.y;
      const distance = Math.sqrt((xd * xd) + (yd * yd));

      this.logger.leaving(me, distance);
      return distance;
    }

    #onConvoCardActivated = async () => {
      const me = this.#onConvoCardActivated.name;
      this.logger.entered(me);

      await this.#findActiveConvo();

      this.logger.leaving(me);
    }

    #onConvoCardChanged = () => {
      const me = this.#onConvoCardChanged.name;
      this.logger.entered(me);

      const el = this.convoCards?.item;
      NH.web.clickElement(el, ['.msg-conversation-listitem__link']);

      this.#resetMessages();
      this.#lastScroller = this.convoCards;

      this.logger.leaving(me);
    }

    #resetMessages = () => {
      this.#messageScroller?.destroy();
      this.#messageScroller = null;
      this.messages;
    }

    #onMessageChanged = () => {
      this.#lastScroller = this.messages;
    }

    #findActiveConvo = async () => {
      const me = this.#findActiveConvo.name;
      this.logger.entered(me);

      try {
        const timeout = 2000;
        const item = await NH.web.waitForSelector(
          '.msg-conversations-container__convo-item-link--active', timeout
        );
        this.convoCards.goto(item.closest('li'));
        // Page loading could still be happening, preventing the previous
        // goto() from doing anything useful.  Try again on the next loop.
        setTimeout(() => {
          this.convoCards.focus();
        }, 0);
      } catch (e) {
        this.logger.log('Active conversation card not found, staying put');
      }

      this.logger.leaving(me);
    }

  }

  /**
   * Class for handling the Notifications page.
   *
   * @extends module:linkedin-tool~Page
   */
  class Notifications extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        pathname: '/notifications/',
        readySelector: LinkedIn.selectorIsPageReady,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get notifications() {
      return this.#notificationScroller;
    }

    nextNotification = new NH.nav.Shortcut(
      'j',
      'Next item',
      () => {
        this.notifications.next();
      }
    );

    prevNotification = new NH.nav.Shortcut(
      'k',
      'Previous item',
      () => {
        this.notifications.prev();
      }
    );

    firstNotification = new NH.nav.Shortcut(
      '<',
      'Go to first item',
      () => {
        this.notifications.first();
      }
    );

    lastNotification = new NH.nav.Shortcut(
      '>',
      'Go to last item',
      () => {
        this.notifications.last();
      }
    );

    focusBrowser = new NH.nav.Shortcut(
      'f',
      'Change browser focus to current item',
      () => {
        this.notifications.focus();
      }
    );

    loadMoreNotifications = new NH.nav.Shortcut(
      'l',
      'Load more notifications',
      () => {
        const me = this.loadMoreNotifications.name;
        const notifications = this.notifications;
        let clicked = false;

        /** Trigger function for {@link NexusHoratio.web.otrot2}. */
        function trigger() {
          // The topButton only shows up when the web app detects new posts.
          const topButton = document.querySelector(
            'button:has([id^="arrow-up"])'
          );
          if (topButton?.checkVisibility()) {
            topButton.click();
            clicked = true;
          }
        }

        /** Action function for {@link NexusHoratio.web.otrot2}. */
        function action() {
          if (notifications.item && clicked) {
            notifications.first();
          }
        }

        const what = {
          name: `${this.id} ${me}`,
          base: document.querySelector(
            this.#notificationsScrollerContainerSelector
          ),
        };
        const how = {
          trigger: trigger,
          action: action,
          duration: 2000,
        };
        NH.web.otrot2(what, how);
      }
    );

    openMeatballMenu = new NH.nav.Shortcut(
      '=',
      'Open the <button>⋯</button> menu',
      () => {
        this.openCommonMenu(this.notifications.item);
      }
    );

    toggleItem = new NH.nav.Shortcut(
      'X',
      'Toggle current notification deletion',
      () => {
        const me = this.toggleItem.name;
        this.logger.entered(me);

        const el = this.notifications.item;
        // Both present and dismissed notifications have an anchor.
        if (!NH.web.clickElement(el, ['p > a'])) {
          this.activateMenuItem(el, ['[role="menuitem"]:has([id^="trash"])']);
        }

        this.logger.leaving(me);
      }
    );

    nextNotificationPlus = new NH.nav.Shortcut(
      'J',
      'Toggle current notification deletion, then next item',
      async () => {
        await this.toggleItem();
        this.nextNotification();
      }
    );

    prevNotificationPlus = new NH.nav.Shortcut(
      'K',
      'Toggle current notification deletion, then previous item',
      async () => {
        await this.toggleItem();
        this.prevNotification();
      }
    );

    #notificationScroller
    #notificationsScrollerContainerSelector =
      `${LinkedIn.selectorIsPrimaryContent}` +
      ` div > div:not([${CKEY}])`;

    #initScrollers = () => {
      this.initNavbarAndFriendsStyleService();
      this.#initNotificationScroller();
    }

    #initNotificationScroller = () => {
      const what = {
        name: `${this.name} cards`,
        containerItems: [
          {
            container: this.#notificationsScrollerContainerSelector,
            items: [
              // Filter tablist
              ':scope > div:not([data-sdui-screen])',
              // Most items
              ':scope [data-testid="lazy-column"] > div',
            ].join(','),
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueNotificationIdentifier,
        classes: [
          LinkedIn.scrollerPrimaryClassName,
          this.scrollerClassName,
        ],
        snapToTop: true,
      };

      this.#notificationScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#notificationScroller);
      this.#notificationScroller.dispatcher
        .on('focused', this.#onNotificationsFocused)
        .on('out-of-range', this.spa.details.focusOnSidebar);
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueNotificationIdentifier = (scroller, element) => {
      const me = this.#uniqueNotificationIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const paths = new Set(element.querySelectorAll('a')
        .values()
        .map(x => new URL(x))
        .map(x => `${x.pathname}${x.search}`));

      const labelled = element.querySelector('[aria-labelledby]');

      if (paths.size) {
        if (labelled) {
          paths.add(scroller.defaultUid(labelled));
        }
        content = paths.values()
          .join('-');
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    #onTablistChange = () => {
      setTimeout(this.#forceNotificationsFocus, 0);
    }

    #forceNotificationsFocus = () => {
      this.notifications.focus();
    }

    #onNotificationsFocused = () => {
      const item = this.notifications.item;
      if (item) {
        const el = item.querySelector('input:checked');
        if (el) {
          item.addEventListener('click', this.#onTablistChange);
          el.focus();
        } else {
          [...item.querySelectorAll('a')]
            .at(NH.base.LAST_ITEM)
            .focus();
        }
      }
    }

  }

  /**
   * Class for handling the Profile page.
   *
   * @extends module:linkedin-tool~Page
   */
  class Profile extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        // eslint-disable-next-line prefer-regex-literals
        pathname: RegExp('^/in/.*', 'u'),
        readySelector: [
          // This is the down arrow in the footer "Select language" dropdown.
          'select ~ svg[id^="caret-down"]',
          // The toolbar can be slow as well.
          '[role="toolbar"]',
        ].join(','),
        readySelectorTimeout: 5000,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
        .addInstance(this);

      spa.details.dispatcher
        .on('activated', this.#onSpaActivated);

      this.#initScrollers();
    }

    /**
     * Different ways of computing UIDs for entry elements.
     * @readonly
     * @enum {Symbol}
     */
    UidMode = {
      ANCHOR: Symbol.for('anchor'),
      ANCHOR_FEED: Symbol.for('anchorFeed'),
      ANCHOR_GROUPS: Symbol.for('anchorGroups'),
      ANCHOR_LEARNING: Symbol.for('anchorLearning'),
      ANCHOR_NEWSLETTERS: Symbol.for('anchorNewsletters'),
      ANCHOR_OVERLAY: Symbol.for('anchorOverlay'),
      ANCHOR_PROFILE: Symbol.for('anchorProfile'),
      ANCHOR_PULSE: Symbol.for('anchorPulse'),
      ANCHOR_SHOWCASE: Symbol.for('anchorShowcase'),
      ARIA_LABEL: Symbol.for('ariaLabel'),
      CKEY: Symbol.for('ckey'),
      COMMENT_URN: Symbol.for('commentUrn'),
      COMPANY: Symbol.for('company'),
      DEFAULT: Symbol.for('default'),
      FALLBACK: Symbol.for('fallback'),
      FOOTER: Symbol.for('footer'),
      HREF: Symbol.for('href'),
      MULTI_IMG: Symbol.for('multiImg'),
      SAFETY: Symbol.for('safety'),
      SCHOOL: Symbol.for('school'),
      TEST_ID: Symbol.for('testId'),
    };

    /** @type {NexusHoratio.nav.Scroller} */
    get entries() {
      if (!this.#entryScroller && this.sections.item) {
        this.#initEntryScroller();
      }

      return this.#entryScroller;
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get sections() {
      return this.#sectionScroller;
    }

    nextSection = new NH.nav.Shortcut(
      'j',
      'Next section',
      () => {
        this.sections.next();
      }
    );

    prevSection = new NH.nav.Shortcut(
      'k',
      'Previous section',
      () => {
        this.sections.prev();
      }
    );

    nextEntry = new NH.nav.Shortcut(
      'n',
      'Next entry in a section',
      () => {
        this.entries?.next();
      }
    );

    prevEntry = new NH.nav.Shortcut(
      'p',
      'Previous entry in a section',
      () => {
        this.entries?.prev();
      }
    );

    firstItem = new NH.nav.Shortcut(
      '<',
      'Go to the first section or entry',
      () => {
        this.#lastScroller.first();
      }
    );

    lastItem = new NH.nav.Shortcut(
      '>',
      'Go to the last section or entry',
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

    showMore = new NH.nav.Shortcut(
      'm',
      'Show more of the current item',
      () => {
        const el = this.#lastScroller.item;
        NH.web.clickElement(el, ['[data-testid="expandable-text-button"]']);
      }
    );

    editItem = new NH.nav.Shortcut(
      'E',
      'Edit the current item (if possible)',
      () => {
        // Some sections have multiple edit buttons, so walk amongst them.
        const el = this.#lastScroller.item;
        this.logger.log('el', el);
      }
    );

    /**
     * Create a CSS child combinator selector of DIVs.
     *
     * @method
     * @param {number} n - The number of DIVs in the selector.
     * @returns {string} N divs like "div > div > ... > div".
     */
    div = (n) => {
      const a = Array(n)
        .fill('div');
      return a.join(' > ');
    }

    #arrowRight = ':has(svg[id^="arrow-right"])';
    #arrowRightNot = `:not(${this.#arrowRight})`;
    #checkingPartialOrder = false

    /* eslint-disable no-magic-numbers */
    #div3 = this.div(3);
    #div4 = this.div(4);
    #div5 = this.div(5);
    #div6 = this.div(6);
    #div7 = this.div(7);
    /* eslint-enable */

    #divAnchorNoArrowRight = `div > a${this.#arrowRightNot}`;
    #divSectionDiv3 = `div > section > ${this.#div3}`;
    #entriesCurrentModes
    #entriesCurrentUid
    #entriesScrollerConfigDefault = Symbol('default');
    #entriesScrollerConfigs = new Map();
    #entriesSelectorAbout = [
      // Fairly simple layout
      `:scope > ${this.#divSectionDiv3}:has(> p) > *`,
    ].join(',');

    #entriesSelectorActivity = [
      // ANCHOR_FEED
      `div[${CKEY}*="posts"]` +
        ' [data-testid="carousel-child-container"] > * > *',
      // HREF
      `div[${CKEY}*="comments"] ${this.#divAnchorNoArrowRight}`,
      // HREF
      `div[${CKEY}*="videos"] ${this.#divAnchorNoArrowRight}`,
      // IMG
      `div[${CKEY}*="images"] ${this.#divAnchorNoArrowRight}`,
      // HREF
      `div[${CKEY}*="articles"] ${this.#divAnchorNoArrowRight}`,
      // Newsletters have both subscribe and posts subsections
      // ANCHOR
      `div[${CKEY}*="newsletters"] div:has(> a[href*="/newsletters/"])`,
      // HREF
      `div[${CKEY}*="newsletters"] div > a[href*="/pulse/"]`,
      // HREF
      `div[${CKEY}*="events"] ${this.#divAnchorNoArrowRight}`,
      // ANCHOR_FEED
      `div[${CKEY}*="documents"] > div > div > div:not(:has(> a > span))`,
    ].join(',');

    #entriesSelectorAnalytics = [
      `:scope:has(> ${this.#div3} > a[href$="/dashboard/"])` +
        ` a${this.#arrowRightNot}`,
    ].join(',');

    #entriesSelectorCauses = [
      // Skip the header.
      ':scope > div > section > div > div:not(:has(> h2))',
    ].join(',')

    #entriesSelectorCertification = [
      // Simple layout
      `:scope > ${this.#divSectionDiv3} > ${this.#div3}`,
    ].join(',');

    /**
     * @todo [(#392)](https://github.com/nexushoratio/userscripts/issues/392)
     * The rare self promotion offering showed up and was able to tune, but
     * will likely need tuning for the "End users" variant.
     */
    #entriesSelectorConnectedAccounts = [
      // Two layouts discovered so far:
      // * Self promotion
      `:scope > ${this.#divSectionDiv3} > ${this.#div4}`,
      `:scope > ${this.#divSectionDiv3} > div > div > a`,
      // * End users
      `:scope > ${this.#divSectionDiv3} > a`,
    ].join(',');

    #entriesSelectorCourses = [
      // Simple layout
      `:scope > ${this.#divSectionDiv3} > div > div`,
    ].join(',')

    #entriesSelectorDefault = [
      // Default catches the edit button on own page.
      `:scope > ${this.#div4}`,
    ].join(',')

    #entriesSelectorEducation = [
      // Sections with footers are one div deeper.
      `:scope > ${this.#divSectionDiv3} > ${this.#div3}[${CKEY}]`,
      `:scope > ${this.#divSectionDiv3} > ${this.#div4}[${CKEY}]`,
    ].join(',');

    #entriesSelectorExperience = [
      // Simple layout
      `:scope > ${this.#divSectionDiv3} > div > div`,
    ].join(',');

    #entriesSelectorFeatured = [
      // Simple carousel
      '[data-testid="carousel-child-container"] > * > *',
    ].join(',');

    #entriesSelectorFooter = [
      // "Show all" buttons
      `hr ~ div > a${this.#arrowRight}`,
    ].join(',');

    #entriesSelectorHighlights = [
      // Simple layout (but does need to be div4 for the few with a footer)
      `:scope > ${this.#divSectionDiv3} > ${this.#div4}`,
    ].join(',');

    #entriesSelectorHonors = [
      // Simple layout
      `:scope > ${this.#divSectionDiv3} > ${this.#div3}`,
    ].join(',')

    #entriesSelectorInterests = [
      // Simple layout, but deep due to multiple tab panels.
      `:scope > ${this.#div6} > ${this.#div3}`,
    ].join(',')

    #entriesSelectorLanguages = [
      // Simple layout
      `:scope > ${this.#divSectionDiv3} > ${this.#div3}`,
    ].join(',')

    #entriesSelectorOrganizations = [
      // Simple layout
      `:scope > ${this.#divSectionDiv3} > ${this.#div3}`,
    ].join(',')

    #entriesSelectorPatents = [
      // Simply layout (was not always this way)
      `:scope > ${this.#divSectionDiv3} > ${this.#div3}`,
    ].join(',')

    #entriesSelectorProjects = [
      // Simple layout
      `:scope > ${this.#divSectionDiv3} > ${this.#div3}`,
    ].join(',')

    #entriesSelectorPublications = [
      // Simply layout (was not always this way)
      `:scope > ${this.#divSectionDiv3} > ${this.#div3}`,
    ].join(',')

    #entriesSelectorRecommendations = [
      `:scope > ${this.#divSectionDiv3}` +
        ` > ${this.#div3}:not(:has(> div > input))`,
    ].join(',')

    #entriesSelectorServices = [
      // Some users have a carousel.
      `:scope > ${this.#divSectionDiv3} > div` +
        ' > div:not([data-testid="carousel-viewport-container"]) > *',
      ':scope [data-testid="carousel-child-container"] > *',
    ].join(',');

    #entriesSelectorSkills = [
      // Filter out the divider, which also has a CKEY.
      `:scope > ${this.#divSectionDiv3} > div > div:not(:has(> hr))`,
    ].join(',')

    #entriesSelectorSuggestedForYou = [
      // May or may not be a list/carousel
      `:scope > ${this.#divSectionDiv3}` +
        ':not(:has(> h2)) > div',
    ].join(',');

    #entriesSelectorTestScores = [
      // Simple layout
      `:scope > ${this.#divSectionDiv3} > div > div`,
    ].join(',')

    #entriesSelectorTopcard = [
      // Most items
      `:scope > ${this.#divSectionDiv3} > * > :is(div, a)` +
        // Skip premium badge
        ':not(:has(> a > svg))' +
        // Skip premium footer
        ':not(:has(> svg[id^="premium"]))' +
        // Skip carousels
        ':not([data-testid="carousel-viewport-container"])',
      // Buttons for Premium background carousel
      ':scope [data-testid="pagination-controls-list"]',
      // Links to external websites
      `:scope > ${this.#divSectionDiv3} > p`,
      // Carousels (private edit footer, DIVs at different levels)
      ':scope' +
        ' [data-testid="carousel-child-container"]' +
        ' div:has(> a[href*="/in/"])',
    ].join(',');

    #entriesSelectorVolunteering = [
      // Simple layout
      ':scope [role="listitem"]',
    ].join(',')

    #entriesUidModeAnchorSelector
    #entryScroller
    #hasDivCheckbox = ':has(> div > div > input[type="checkbox"])';
    #lastScroller
    #modeUidSelectorId
    #modeUidSelectorTestId
    #sectionScroller
    #sectionUidPrefixes = new Map();

    // Known sections in "curr next" pairs, suitable for tsort.
    #sectionsPartialOrder = new Set([

      'About, Activity',
      'About, ExperienceTopLevelSection',
      'About, Featured',
      'About, Services',
      'Activity, ExperienceTopLevelSection',
      'Activity, Skills',
      'Analytics, About',
      'CertificationTopLevel, CourseTopLevelSection',
      'CertificationTopLevel, HonorsTopLevel',
      'CertificationTopLevel, Interests',
      'CertificationTopLevel, Organizations',
      'CertificationTopLevel, Patents',
      'CertificationTopLevel, Projects',
      'CertificationTopLevel, PublicationTopLevelSection',
      'CertificationTopLevel, RecommendationsTopLevel',
      'CertificationTopLevel, Skills',
      'CertificationTopLevel, VolunteerExperienceTopLevel',
      'ConnectedAccountsTopLevel, CertificationTopLevel',
      'ConnectedAccountsTopLevel, RecommendationsTopLevel',
      'ConnectedAccountsTopLevel, Skills',
      'CourseTopLevelSection, Causes',
      'CourseTopLevelSection, HonorsTopLevel',
      'CourseTopLevelSection, Interests',
      'CourseTopLevelSection, LanguageTopLevel',
      'CourseTopLevelSection, Organizations',
      'EducationTopLevelSection, Causes',
      'EducationTopLevelSection, CertificationTopLevel',
      'EducationTopLevelSection, ConnectedAccountsTopLevel',
      'EducationTopLevelSection, CourseTopLevelSection',
      'EducationTopLevelSection, HonorsTopLevel',
      'EducationTopLevelSection, Interests',
      'EducationTopLevelSection, LanguageTopLevel',
      'EducationTopLevelSection, Organizations',
      'EducationTopLevelSection, Patents',
      'EducationTopLevelSection, Projects',
      'EducationTopLevelSection, PublicationTopLevelSection',
      'EducationTopLevelSection, RecommendationsTopLevel',
      'EducationTopLevelSection, Skills',
      'EducationTopLevelSection, VolunteerExperienceTopLevel',
      'ExperienceTopLevelSection, Causes',
      'ExperienceTopLevelSection, CertificationTopLevel',
      'ExperienceTopLevelSection, EducationTopLevelSection',
      'ExperienceTopLevelSection, Interests',
      'ExperienceTopLevelSection, RecommendationsTopLevel',
      'ExperienceTopLevelSection, Skills',
      'ExperienceTopLevelSection, VolunteerExperienceTopLevel',
      'Featured, Activity',
      'HonorsTopLevel, Interests',
      'HonorsTopLevel, LanguageTopLevel',
      'HonorsTopLevel, Organizations',
      'HonorsTopLevel, TestScoresTopLevel',
      'Interests, Causes',
      'LanguageTopLevel, Causes',
      'LanguageTopLevel, Interests',
      'LanguageTopLevel, Organizations',
      'Organizations, Causes',
      'Organizations, Interests',
      'Patents, CourseTopLevelSection',
      'Patents, HonorsTopLevel',
      'Patents, Interests',
      'Projects, Causes',
      'Projects, CourseTopLevelSection',
      'Projects, Interests',
      'Projects, LanguageTopLevel',
      'Projects, PublicationTopLevelSection',
      'Projects, RecommendationsTopLevel',
      'Projects, Skills',
      'Projects, VolunteerExperienceTopLevel',
      'PublicationTopLevelSection, Causes',
      'PublicationTopLevelSection, CourseTopLevelSection',
      'PublicationTopLevelSection, HonorsTopLevel',
      'PublicationTopLevelSection, Interests',
      'PublicationTopLevelSection, LanguageTopLevel',
      'PublicationTopLevelSection, Organizations',
      'PublicationTopLevelSection, Patents',
      'RecommendationsTopLevel, Causes',
      'RecommendationsTopLevel, CourseTopLevelSection',
      'RecommendationsTopLevel, HonorsTopLevel',
      'RecommendationsTopLevel, Interests',
      'RecommendationsTopLevel, LanguageTopLevel',
      'RecommendationsTopLevel, Organizations',
      'RecommendationsTopLevel, Patents',
      'RecommendationsTopLevel, PublicationTopLevelSection',
      'SalesInsightsOrHighlights, About',
      'SalesInsightsOrHighlights, Activity',
      'Services, Activity',
      'Services, Featured',
      'Skills, CourseTopLevelSection',
      'Skills, HonorsTopLevel',
      'Skills, Interests',
      'Skills, LanguageTopLevel',
      'Skills, Organizations',
      'Skills, Patents',
      'Skills, PublicationTopLevelSection',
      'Skills, RecommendationsTopLevel',
      'SuggestedForYou, Analytics',
      'TestScoresTopLevel, Causes',
      'TestScoresTopLevel, LanguageTopLevel',
      'Topcard, About',
      'Topcard, Activity',
      'Topcard, Analytics',
      'Topcard, EducationTopLevelSection',
      'Topcard, Featured',
      'Topcard, SalesInsightsOrHighlights',
      'Topcard, SimilarTo',
      'Topcard, SuggestedForYou',
      'VolunteerExperienceTopLevel, CourseTopLevelSection',
      'VolunteerExperienceTopLevel, HonorsTopLevel',
      'VolunteerExperienceTopLevel, Interests',
      'VolunteerExperienceTopLevel, LanguageTopLevel',
      'VolunteerExperienceTopLevel, Organizations',
      'VolunteerExperienceTopLevel, PublicationTopLevelSection',
      'VolunteerExperienceTopLevel, RecommendationsTopLevel',
      'VolunteerExperienceTopLevel, Skills',

    ]);

    #uidModeHrefs

    #initScrollers = () => {
      this.#initModeToUidHelpers();
      this.#initEntryScrollerConfigs();
      this.initNavbarAndFriendsStyleService();
      this.#initSectionScroller();
    }

    /**
     * Create a CSS attribute selector with an ignore list.
     *
     * @example
     * [x]:not([[x]="foo"]):not([x]="bar")
     *
     * @method
     * @param {string} attr - Attribute.
     * @param {string[]} ignore - Values to ignore.
     * @returns {string} CSS selector.
     */
    #modeAttrHelperSelector = (attr, ignore) => {
      const positive = `[${attr}]`;
      const negative = ignore.map(x => `:not([${attr}="${x}"])`)
        .join('');
      const ret = positive + negative;
      return ret;
    }

    #initModeToUidHelpers = () => {
      this.#modeUidSelectorId = this.#modeAttrHelperSelector('id', [
        'calendar-small',
        'company-accent-4',
        'link-external-small',
        'school-accent-4',
      ]);
      this.#modeUidSelectorTestId = this.#modeAttrHelperSelector(
        'data-testid', [
          'expandable-text-box',
          'expandable-text-button',
        ]
      );
      this.#uidModeHrefs = new Map([
        [this.UidMode.ANCHOR_FEED, 'feed'],
        [this.UidMode.ANCHOR_GROUPS, 'groups'],
        [this.UidMode.ANCHOR_LEARNING, 'learning'],
        [this.UidMode.ANCHOR_NEWSLETTERS, 'newsletters'],
        [this.UidMode.ANCHOR_PROFILE, 'in'],
        [this.UidMode.ANCHOR_PULSE, 'pulse'],
        [this.UidMode.ANCHOR_SHOWCASE, 'showcase'],
        [this.UidMode.COMPANY, 'company'],
        [this.UidMode.SAFETY, 'safety'],
        [this.UidMode.SCHOOL, 'school'],
      ].map(x => [x[0], {href: `[href*="/${x[1]}/"]`}]));

      this.#entriesUidModeAnchorSelector = [
        'a',
        ':not([href$="#"])',
      ].concat(this.#uidModeHrefs.values()
        .map(x => `:not(${x.href})`)
        .toArray())
        .join('');
    }

    #initSectionScroller = () => {
      const what = {
        name: `${this.name} sections`,
        containerItems: [
          {
            container: `${LinkedIn.selectorIsPrimaryContent}` +
              ' [data-testid="lazy-column"]',
            items: [
              // Most sections
              `:scope div[${CKEY}^="com.linkedin.sdui.profile.card."]`,
              // Analytics (aka Dashboard)
              ':scope > div > div[id^="profileCards"]' +
                ` > div:not([${CKEY}^="com.linkedin.sdui.profile.card."])` +
                ' > div > section',
              // Interests
              ':scope div[id^="profileCards"] > div > section',
            ].join(','),
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueSectionIdentifier,
        classes: [
          LinkedIn.scrollerPrimaryClassName,
          this.scrollerClassName,
        ],
        snapToTop: true,
      };

      this.#sectionScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#sectionScroller);
      this.#sectionScroller.dispatcher
        .on('changed', this.#onSectionsChanged)
        .on('focused', this.#onSectionsFocused);

      this.#lastScroller = this.#sectionScroller;
    }

    #initEntryScrollerConfigs = () => {  // eslint-disable-line max-lines-per-function, max-statements
      this.#entriesScrollerConfigs.set(
        this.#entriesScrollerConfigDefault, {
          uidCallback: this.#entriesUidFromModes,
          selectors: [
            this.#entriesSelectorDefault,
            this.#entriesSelectorFooter,
          ],
          modes: [this.UidMode.FOOTER],
        }
      );
      this.#entriesScrollerConfigs.set('Topcard', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [this.#entriesSelectorTopcard],
        modes: [
          this.UidMode.ANCHOR_OVERLAY,
          this.UidMode.ARIA_LABEL,
          this.UidMode.ANCHOR,
          this.UidMode.MULTI_IMG,
          this.UidMode.SAFETY,
          this.UidMode.HREF,
        ],
      });
      this.#entriesScrollerConfigs.set('SuggestedForYou', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [this.#entriesSelectorSuggestedForYou],
        modes: [this.UidMode.ANCHOR_OVERLAY],
      });
      this.#entriesScrollerConfigs.set('SalesInsightsOrHighlights', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorHighlights,
          this.#entriesSelectorFooter,
        ],
        modes: [
          this.UidMode.COMPANY,
          this.UidMode.ANCHOR_PROFILE,
          this.UidMode.ARIA_LABEL,
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('Analytics', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorAnalytics,
          this.#entriesSelectorFooter,
        ],
        modes: [
          this.UidMode.HREF,
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('About', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [this.#entriesSelectorAbout],
        modes: [
          this.UidMode.ANCHOR_OVERLAY,
          this.UidMode.DEFAULT,
        ],
      });
      this.#entriesScrollerConfigs.set('Services', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorServices,
          this.#entriesSelectorFooter,
        ],
        modes: [
          this.UidMode.MULTI_IMG,
          this.UidMode.HREF,
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('Featured', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [this.#entriesSelectorFeatured],
        modes: [
          this.UidMode.SAFETY,
          this.UidMode.ANCHOR_FEED,
          this.UidMode.ANCHOR_LEARNING,
          this.UidMode.ANCHOR_NEWSLETTERS,
          this.UidMode.ANCHOR_OVERLAY,
          this.UidMode.ANCHOR_PULSE,
          this.UidMode.ANCHOR_PROFILE,
        ],
      });
      this.#entriesScrollerConfigs.set('Activity', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorActivity,
          this.#entriesSelectorFooter,
        ],
        modes: [
          this.UidMode.ANCHOR_FEED,
          this.UidMode.COMMENT_URN,
          this.UidMode.MULTI_IMG,
          this.UidMode.ANCHOR_PULSE,
          this.UidMode.ANCHOR_NEWSLETTERS,
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('ExperienceTopLevelSection', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorExperience,
          this.#entriesSelectorFooter,
        ],
        modes: [
          this.UidMode.ANCHOR_OVERLAY,
          this.UidMode.COMPANY,
          this.UidMode.SCHOOL,
          this.UidMode.FOOTER,
          // CKEY actually looks stable here.
          this.UidMode.CKEY,
          this.UidMode.ANCHOR_PROFILE,
        ],
      });
      this.#entriesScrollerConfigs.set('EducationTopLevelSection', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorEducation,
          this.#entriesSelectorFooter,
        ],
        modes: [
          this.UidMode.SCHOOL,
          this.UidMode.ANCHOR_OVERLAY,
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('ConnectedAccountsTopLevel', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [this.#entriesSelectorConnectedAccounts],
        modes: [
          this.UidMode.MULTI_IMG,
          this.UidMode.HREF,
        ],
      });
      this.#entriesScrollerConfigs.set('CertificationTopLevel', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorCertification,
          this.#entriesSelectorFooter,
        ],
        modes: [
          // /safety/go links often go to external certification sites.
          this.UidMode.SAFETY,
          this.UidMode.ANCHOR_OVERLAY,
          this.UidMode.COMPANY,
          this.UidMode.SCHOOL,
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('Projects', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorProjects,
          this.#entriesSelectorFooter,
        ],
        modes: [
          this.UidMode.SAFETY,
          this.UidMode.ANCHOR_OVERLAY,
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('VolunteerExperienceTopLevel', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorVolunteering,
          this.#entriesSelectorFooter,
        ],
        modes: [
          this.UidMode.COMPANY,
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('Skills', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorSkills,
          this.#entriesSelectorFooter,
        ],
        modes: [
          // CKEY actually looks stable here.
          this.UidMode.CKEY,
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('RecommendationsTopLevel', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorRecommendations,
          this.#entriesSelectorFooter,
        ],
        modes: [
          this.UidMode.ANCHOR_PROFILE,
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('PublicationTopLevelSection', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorPublications,
          this.#entriesSelectorFooter,
        ],
        modes: [
          this.UidMode.SAFETY,
          this.UidMode.ANCHOR_OVERLAY,
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('Patents', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorPatents,
          this.#entriesSelectorFooter,
        ],
        modes: [
          this.UidMode.SAFETY,
          this.UidMode.ANCHOR_OVERLAY,
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('CourseTopLevelSection', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorCourses,
          this.#entriesSelectorFooter,
        ],
        modes: [
          // MULTI_IMG has caused duplicates
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('HonorsTopLevel', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorHonors,
          this.#entriesSelectorFooter,
        ],
        modes: [
          // MULTI_IMG has caused duplicates
          this.UidMode.ANCHOR_OVERLAY,
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('TestScoresTopLevel', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorTestScores,
          this.#entriesSelectorFooter,
        ],
        modes: [
          // MULTI_IMG has caused duplicates
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('LanguageTopLevel', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorLanguages,
          this.#entriesSelectorFooter,
        ],
        modes: [
          this.UidMode.FOOTER,
          this.UidMode.DEFAULT,
        ],
      });
      this.#entriesScrollerConfigs.set('Organizations', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorOrganizations,
          this.#entriesSelectorFooter,
        ],
        modes: [
          this.UidMode.FOOTER,
          this.UidMode.DEFAULT,
        ],
      });
      this.#entriesScrollerConfigs.set('Interests', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          this.#entriesSelectorInterests,
          this.#entriesSelectorFooter,
        ],
        modes: [
          this.UidMode.ANCHOR_NEWSLETTERS,
          this.UidMode.ANCHOR_PROFILE,
          this.UidMode.COMPANY,
          this.UidMode.ANCHOR_SHOWCASE,
          this.UidMode.ANCHOR_GROUPS,
          this.UidMode.SCHOOL,
          this.UidMode.FOOTER,
        ],
      });
      this.#entriesScrollerConfigs.set('Causes', {
        uidCallback: this.#entriesUidFromModes,
        selectors: [
          // Small section
          this.#entriesSelectorCauses,
        ],
        modes: [
          // Nothing better to use.
          this.UidMode.DEFAULT,
        ],
      });
    }

    #initEntryScroller = () => {
      const me = this.#initEntryScroller.name;
      this.logger.entered(me, 'current section', this.sections.itemUid);

      const config = this.#entriesScrollerConfigs.get(
        this.sections.itemUid
      ) ?? this.#entriesScrollerConfigs.get(
        this.#entriesScrollerConfigDefault
      );

      const what = {
        name: `${this.name} entries`,
        base: this.sections.item,
        selectors: config.selectors,
      };

      const how = {
        uidCallback: this.#entriesUidShim,
        classes: [
          LinkedIn.scrollerSecondaryClassName,
          this.scrollerClassName,
        ],
        autoActivate: true,
        snapToTop: false,
      };

      this.#entriesCurrentUid = config.uidCallback;
      this.#entriesCurrentModes = config.modes;

      this.#entryScroller = new NH.nav.Scroller(what, how);
      this.#entryScroller.dispatcher
        .on('changed', this.#onEntriesChanged)
        .on('out-of-range', this.#returnToSections);

      this.logger.leaving(me);
    }

    /**
     * Compute all UIDs for the requested modes.
     *
     * @method
     * @param {NexusHoratio.nav.Scroller} scroller - Scroller instance.
     * @param {external:Element} element - Element to examine.
     * @param {UidMode[]} modes - Computation modes to consider.
     * @returns {Map<UidMode, string>} All computed values.
     */
    #entriesModeToUid = (scroller, element, modes) => {  // eslint-disable-line max-lines-per-function, max-statements, complexity
      const me = this.#entriesModeToUid.name;
      this.logger.entered(me, element, modes);

      const results = new Map();

      // Different types may get additional post-processing.
      let content = null;
      let href = null;

      for (const mode of modes) {
        const hrefSelector = `a${this.#uidModeHrefs.get(mode)?.href}`;
        let scratch = null;
        content = null;
        href = null;
        switch (mode) {
          case this.UidMode.ANCHOR:
            href = element.querySelector(this.#entriesUidModeAnchorSelector)
              ?.href;
            break;
          case this.UidMode.ANCHOR_FEED:
          case this.UidMode.ANCHOR_LEARNING:
          case this.UidMode.ANCHOR_NEWSLETTERS:
          case this.UidMode.ANCHOR_PROFILE:
            href = element.querySelector(hrefSelector)?.href;
            break;
          case this.UidMode.ANCHOR_GROUPS:
          case this.UidMode.ANCHOR_PULSE:
          case this.UidMode.ANCHOR_SHOWCASE:
            scratch = element.matches(hrefSelector)
              ? element
              : element.querySelector(hrefSelector);
            href = scratch?.href;
            break;
          case this.UidMode.COMPANY:
          case this.UidMode.SCHOOL:
            scratch = element.querySelector(hrefSelector)?.href;
            if (scratch) {
              // The same target may be referenced more than once.
              content = new URL(scratch).pathname +
                scroller.defaultUid(element);
            }
            break;
          case this.UidMode.ANCHOR_OVERLAY:
            scratch = element.querySelector('a[href*="/in/"]')?.href;
            if (scratch) {
              // eslint-disable-next-line prefer-regex-literals
              const re = RegExp(
                '^/in/[^/]*/(?:overlay|edit|opportunities)/', 'u'
              );
              const overlayUrl = new URL(scratch);
              const suffix = '/#';
              if (re.test(overlayUrl.pathname)) {
                href = scratch;
              } else if (overlayUrl.href.endsWith(suffix)) {
                // Using content because we know this will match /in/ later.
                content = overlayUrl.pathname + suffix;
              }
            }
            break;
          case this.UidMode.ARIA_LABEL:
            content = element.ariaLabel ||
              element.querySelector('[aria-label]')
                ?.getAttribute('aria-label');
            break;
          case this.UidMode.CKEY:
            content = LinkedIn.ckeyIdentifier(element)
              ?.replace('com.linkedin.sdui.profile.', '');
            break;
          case this.UidMode.COMMENT_URN:
            // The ?? is so there is always a valid URL
            scratch = new URL(element.href ?? document.location)
              .searchParams;
            content = scratch.get('dashReplyUrn') ??
              scratch.get('dashCommentUrn');
            break;
          case this.UidMode.DEFAULT:
            content = scroller.defaultUid(element);
            break;
          case this.UidMode.FALLBACK:
            // No-op
            break;
          case this.UidMode.FOOTER:
            scratch = element.matches(this.#entriesSelectorFooter);
            if (scratch) {
              href = element.href;
            }
            break;
          case this.UidMode.HREF:
            scratch = element.matches(this.#entriesSelectorFooter);
            if (!scratch) {
              href = element.href;
            }
            break;
          case this.UidMode.MULTI_IMG:
            scratch = [];
            for (const img of element.querySelectorAll('img')) {
              scratch.push(new URL(img.src).pathname);
            }
            content = scratch.join('|');
            break;
          case this.UidMode.SAFETY:
            scratch = element.querySelector(hrefSelector)?.href;
            if (scratch) {
              content = new URL(scratch).searchParams.get('urlhash');
              this.logger.log('safety details',
                new URL(scratch).searchParams);
            }
            break;
          case this.UidMode.TEST_ID:
            scratch = element.matches(this.#modeUidSelectorTestId)
              ? element
              : element.querySelector(this.#modeUidSelectorTestId);
            content = scratch?.dataset.testid;
            break;
          default:
            NH.base.issues.post(
              'Unsupported profile entry mode:', mode.description
            );
        }
        if (content) {
          results.set(mode, content);
        } else if (href) {
          try {
            const url = new URL(href);
            const pathname = url.pathname;
            const extra = element.parentElement.matches(':has(hr)')
              ? '-hr'
              : '';
            results.set(mode, pathname + extra);
            if (document.location.pathname === pathname) {
              if (mode === this.UidMode.HREF) {
                this.logger.log('ignoring self href');
                results.delete(mode);
              } else {
                this.logger.log('points to self', mode.description);
              }
            }
          } catch (e) {
            this.logger.log('caught while examining href:', e);
          }
        }
      }

      this.logger.leaving(me, results);
      return results;
    }

    /**
     * Suggest UID sources.
     *
     * @method
     * @param {NexusHoratio.nav.Scroller} scroller - Scroller instance.
     * @param {external:Element} element - Element to examine.
     */
    #entriesSuggestUids = (scroller, element) => {
      const me = this.#entriesSuggestUids.name;
      this.logger.entered(me, element);

      const suggestions = [];

      const results = this.#entriesModeToUid(
        scroller, element, Object.values(this.UidMode)
      );
      for (const [key, value] of results.entries()) {
        suggestions.push(key);
        this.logger.log(key.description, value);
      }

      const page = new URL(document.location);
      const anchors = new Set(element.querySelectorAll('a')
        .values()
        .map(x => x.href)
        .filter(x => !['/', page.pathname].includes(new URL(x).pathname)));
      const ids = element.querySelectorAll(this.entriesUidSelectorId);

      if (anchors.size > 1) {
        suggestions.push('anchors');
        this.logger.log('Anchors to consider:', anchors);
      }

      if (ids.length > 1) {
        suggestions.push('ids');
        this.logger.log('IDs to consider:', ids);
      }

      this.logger.leaving(me, 'Suggested:', suggestions);
    }

    /**
     * Return the first UID computed from supported modes.
     *
     * @method
     * @param {NexusHoratio.nav.Scroller} scroller - Scroller instance.
     * @param {external:Element} element - Element to examine.
     * @returns {{0: UidMode, 1: string}} How the UID was computed, and
     * value.
     */
    #entriesUidFromModes = (scroller, element) => {
      const me = this.#entriesUidFromModes.name;
      this.logger.entered(me, element);

      const results = this.#entriesModeToUid(
        scroller, element, this.#entriesCurrentModes
      );

      if (results.size === 0) {
        this.#entriesSuggestUids(scroller, element);
        results.set(this.UidMode.FALLBACK, scroller.defaultUid(element));
      }

      const [mode, uid] = results
        .entries()
        .next().value;

      this.logger.leaving(me, mode, uid);
      return [mode, uid];
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueSectionIdentifier = (scroller, element) => {  // eslint-disable-line max-statements, max-lines-per-function
      const me = this.#uniqueSectionIdentifier.name;
      this.logger.entered(me, element);

      // There are two types of prefixes: One with a magic string, another
      // with url.  We need both.
      const prefixMagic = this.#sectionUidPrefixes.get(
        window.location.pathname
      );
      const twoBack = -2;
      const prefixUrl = [
        prefixMagic.split('.ref')[0],
        '.ref',
        window.location.pathname.split('/')
          .at(twoBack),
      ].join('');

      let content = '';
      let cardId = '';
      const key = LinkedIn.ckeyIdentifier(element);
      const similarTo = element.closest(
        `[${CKEY}^="ProfilePostConnectDrawer"]`
      );
      const analytics = element.querySelector('a[href$="/dashboard/"]');
      const interests = element.querySelector(`h2[${CKEY}$="_Interests`);

      if (key) {
        content = key;
        if (key.startsWith(prefixMagic)) {
          cardId = key.slice(prefixMagic.length);
        } else if (key.startsWith(prefixUrl)) {
          cardId = key.slice(prefixUrl.length);
        }
      }
      if (similarTo) {
        content = 'SimilarTo';
      }
      if (analytics) {
        content = 'Analytics';
      }
      if (interests) {
        content = 'Interests';
      }
      if (cardId) {
        content = cardId;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #entriesUidShim = (scroller, element) => {
      const [mode, content] = this.#entriesCurrentUid(scroller, element);
      return [mode.description, content].join('-');
    }

    #resetEntries = () => {
      this.#entryScroller?.destroy();
      this.#entryScroller = null;
      this.entries;
    }

    /**
     * @method
     * @implements {NexusHoratio.base.Dispatcher~Handler}
     * @param {string} type - Event type.
     * @param {NexusHoratio.spa.Page~Pages} pages - Updated pages information.
     */
    #onSpaActivated = async (type, pages) => {
      const me = this.#onSpaActivated.name;
      this.logger.entered(me);

      let prefix = `Skipping as not a ${this.name} page`;
      if (pages.active.has(this)) {
        // When returning to the previous page, the URL change is detected
        // first (triggering this method) before the page is updated.  In that
        // situation, this can see the old Topcard.  By mapping pathname to
        // prefix (which seems stable), this will use the previous value
        // rather than getting the wrong one.
        const pathname = window.location.pathname;
        prefix = this.#sectionUidPrefixes.get(pathname);
        if (!prefix) {
          const TOP_CARD = 'Topcard';
          const selector = `[${CKEY}$="${TOP_CARD}"]`;
          const timeout = 8000;
          // Grab the per-user prefix for the current profile that is used for
          // many `section` identifiers.
          try {
            const topCard = await NH.web.waitForSelector(selector, timeout);
            prefix = topCard?.getAttribute(CKEY)
              ?.slice(0, -TOP_CARD.length);
            this.#sectionUidPrefixes.set(pathname, prefix);
          } catch (e) {
            NH.base.issues.post(
              `${TOP_CARD} timed out`,
              'See https://github.com/nexushoratio/userscripts/issues/302#issuecomment-5269123801'
            );
          }
        }
      }

      this.logger.leaving(me, prefix);
    }

    #checkPartialOrder = () => {
      const me = this.#checkPartialOrder.name;
      this.logger.entered(me, this.#checkingPartialOrder);

      if (!this.#checkingPartialOrder) {
        this.#checkingPartialOrder = true;
        const startItem = this.sections.item;
        this.sections.last();
        const lastItem = this.sections.item;
        this.sections.first();

        while (this.sections.item !== lastItem) {
          const left = this.sections.itemUid;
          this.sections.next();
          const right = this.sections.itemUid;
          const pair = `${left}, ${right}`;
          if (left && right && !this.#sectionsPartialOrder.has(pair)) {
            this.#sectionsPartialOrder.add(pair);
            NH.base.issues.post('Missing Profile pairing', `'${pair}',`);
          }
        }
        this.sections.goto(startItem);
        this.#checkingPartialOrder = false;
      }

      this.logger.leaving(me);
    }

    #onEntriesChanged = () => {
      this.#lastScroller = this.entries;
    }

    /**
     * Selecting a different tab triggers the Scroller `watchForClicks`
     * feature, which eventually calls `focus()`.  Since we have a Scroller
     * based `focused` handler to ensure the correct tablist button has
     * browser focus, we end up focusing on the old button.
     *
     * We handle this by calling `focus()` again on the next JS event loop.
     */
    #onTablistChange = () => {
      setTimeout(this.#forceSectionsFocus, 0);
    }

    #forceSectionsFocus = () => {
      this.sections.focus();
    }

    #onSectionsChanged = () => {
      this.#resetEntries();
      this.#lastScroller = this.sections;
      if (litOptions.enableAlertUnknownProfileSections) {
        this.#checkPartialOrder();
      }
    }

    #onSectionsFocused = () => {
      let el = this.sections.item?.querySelector(
        this.#hasDivCheckbox
      );
      if (el) {
        // Shipping the org chart.
        if (this.sections.itemUid === 'RecommendationsTopLevel') {
          el = el.parentElement;
        }
        el.addEventListener('click', this.#onTablistChange);
        el.querySelector('input:checked')
          .focus();
      }
    }

    #returnToSections = () => {
      this.sections.item = this.sections.item;
    }

  }

  /**
   * Class for handling Suggestions for you: Post View
   *
   * @todo [(#264)](https://github.com/nexushoratio/userscripts/issues/264)
   * Support **Saved Posts and Articles** Page
   *
   * @extends module:linkedin-tool~Page
   */
  class SavedPostsAndArticles extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        name: 'Saved Posts and Articles',
        pathname: '/my-items/saved-posts/',
        readySelector: LinkedIn.pageReadySelector,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.ONE);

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
    #selectorLoadMoreButton = 'button.scaffold-finite-scroll__load-button';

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
              // Tablist
              '#search-reusables__filters-bar',
              // Posts
              'ul[role="list"] > li',
              // Show more results
              `:has(> ${this.#selectorLoadMoreButton})`,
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
        snapToTop: true,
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
    #uniquePrimaryIdentifier = (scroller, element) => {  // eslint-disable-line max-statements
      const me = this.#uniquePrimaryIdentifier.name;
      this.logger.entered(me, element);

      let mode = '';
      let content = '';
      const id = (element.id ?? '').split('__')
        .at(1);
      const urn = element.querySelector('[data-chameleon-result-urn]')
        ?.dataset.chameleonResultUrn;
      const loadMoreButton = element.querySelector(
        this.#selectorLoadMoreButton
      );

      if (id) {
        mode = 'id';
        content = id;
      }
      if (urn) {
        content = urn;
      }
      if (loadMoreButton) {
        content = 'load-more';
      }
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

  /**
   * Class for handling the Creator Dashboard: Performance page.
   *
   * @extends module:linkedin-tool~Page
   */
  class CreatorDashboardPerformance extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        name: 'Creator Dashboard: Performance',
        // eslint-disable-next-line prefer-regex-literals
        pathname: RegExp('^/(?:dashboard|creator/grow/performance)/', 'u'),
        readySelector: LinkedIn.selectorIsPageReady,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
        .setShortName(this.name)
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get entries() {
      if (!this.#entriesScroller && this.sections.item) {
        this.#initEntriesScroller();
      }

      return this.#entriesScroller;
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get sections() {
      return this.#sectionsScroller;
    }

    nextSection = new NH.nav.Shortcut(
      'j',
      'Next section',
      () => {
        this.sections.next();
      }
    );

    prevSection = new NH.nav.Shortcut(
      'k',
      'Previous section',
      () => {
        this.sections.prev();
      }
    );

    nextEntry = new NH.nav.Shortcut(
      'n',
      'Next entry',
      () => {
        this.entries?.next();
      }
    );

    prevEntry = new NH.nav.Shortcut(
      'p',
      'Previous entry',
      () => {
        this.entries?.prev();
      }
    );

    firstItem = new NH.nav.Shortcut(
      '<',
      'Go to the first section or entry',
      () => {
        this.#lastScroller.first();
      }
    );

    lastItem = new NH.nav.Shortcut(
      '>',
      'Go to the last section or entry',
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

    #entriesScroller
    #lastScroller
    #sectionsScroller

    #initScrollers = () => {
      this.#initSectionsScroller();
    }

    #initSectionsScroller = () => {
      const what = {
        name: `${this.name} sections`,
        containerItems: [
          {
            container: LinkedIn.selectorIsPrimaryContent,
            items: [
              // Simple sector
              ':scope > div > div',
            ].join(','),
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueSectionsIdentifier,
        classes: [
          LinkedIn.scrollerPrimaryClassName,
          this.scrollerClassName,
        ],
        snapToTop: true,
      };

      this.#sectionsScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#sectionsScroller);
      this.#sectionsScroller.dispatcher
        .on('changed', this.#onSectionsChanged)
        .on('out-of-range', this.#onSectionsOutOfRange);

      this.#lastScroller = this.#sectionsScroller;
    }

    #initEntriesScroller = () => {
      const what = {
        name: `${this.name} entries`,
        base: this.sections.item,
        selectors: [
          [
            // Carousel
            '[data-testid="carousel-child-container"] > div > div',
            // List headers
            ':scope > div > div > div > div > div > div > div:has(> div)',
            // List content
            ':scope > div > div > div > div > div > div > div > a',
          ].join(','),
        ],
      };

      const how = {
        uidCallback: this.#uniqueEntriesIdentifier,
        classes: [
          LinkedIn.scrollerSecondaryClassName,
          this.scrollerClassName,
        ],
        autoActivate: true,
        snapToTop: false,
      };

      this.#entriesScroller = new NH.nav.Scroller(what, how);
      this.#entriesScroller.dispatcher
        .on('changed', this.#onEntriesChanged)
        .on('out-of-range', this.#returnToSections);
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueSectionsIdentifier = (scroller, element) => {
      const me = this.#uniqueSectionsIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const h2 = LinkedIn.h2(element);
      const p = element
        .querySelectorAll(':scope div:has(> div > div > div > button) p')
        .values()
        .map(x => x.innerText.trim())
        .toArray()
        .join('; ');

      if (p) {
        content = p;
      }
      if (h2) {
        content = h2;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueEntriesIdentifier = (scroller, element) => {
      const me = this.#uniqueEntriesIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const h2 = LinkedIn.h2(element);
      const p = element.querySelector('p')?.innerText.trim();

      if (p) {
        content = p;
      }
      if (h2) {
        content = h2;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    #onSectionsChanged = () => {
      this.#resetEntries();
      this.#lastScroller = this.sections;
    }

    #resetEntries = () => {
      this.#entriesScroller?.destroy();
      this.#entriesScroller = null;
      this.entries;
    }

    /**
     * @method
     * @implements {NexusHoratio.base.Dispatcher~Handler}
     * @param {string} type - Event type.
     * @param {NexusHoratio.nav.Scroller~Event} evt - Data sent along with
     * event.
     */
    #onSectionsOutOfRange = (type, evt) => {
      if (evt.delta < 0) {
        this.spa.details.focusOnSidebar();
      } else {
        this.spa.details.focusOnAside();
      }
    }

    #onEntriesChanged = () => {
      this.#lastScroller = this.entries;
    }

    #returnToSections = () => {
      this.sections.item = this.sections.item;
    }

  }

  /**
   * Class for handling the Search Appearances page.
   *
   * @extends module:linkedin-tool~Page
   */
  class AnalyticsSearchAppearances extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        pathname: '/analytics/search-appearances/',
        readySelector: LinkedIn.selectorIsPageReady,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.ONE);

      this.addService(VMKeyboardService)
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get entries() {
      if (!this.#entriesScroller && this.sections.item) {
        this.#initEntriesScroller();
      }

      return this.#entriesScroller;
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get sections() {
      return this.#sectionsScroller;
    }

    nextSection = new NH.nav.Shortcut(
      'j',
      'Next section',
      () => {
        this.sections.next();
      }
    );

    prevSection = new NH.nav.Shortcut(
      'k',
      'Previous section',
      () => {
        this.sections.prev();
      }
    );

    nextEntry = new NH.nav.Shortcut(
      'n',
      'Next entry in a section',
      () => {
        this.entries?.next();
      }
    );

    prevEntry = new NH.nav.Shortcut(
      'p',
      'Previous entry in a section',
      () => {
        this.entries?.prev();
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

    engageItem = new NH.nav.Shortcut(
      'E',
      'Engage the item (Message, View, Search, etc)',
      () => {
        NH.web.clickElement(this.entries.item, ['a.artdeco-button']);
      }
    );

    static #addon = 'member-analytics-addon'

    #entriesScroller
    #lastScroller
    #sectionsScroller

    #initScrollers = () => {
      this.initNavbarAndFriendsStyleService();
      this.#initSectionsScroller();
    }

    #initSectionsScroller = () => {
      const what = {
        name: `${this.name} sections`,
        containerItems: [
          {
            container: `${LinkedIn.selectorIsPrimaryContent}` +
              ' > div > div > div > div',
            items: 'section',
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueSectionsIdentifier,
        classes: [
          LinkedIn.scrollerPrimaryClassName,
          this.scrollerClassName,
        ],
        snapToTop: true,
      };

      this.#sectionsScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#sectionsScroller);
      this.#sectionsScroller.dispatcher
        .on('changed', this.#onSectionsChanged)
        .on('out-of-range', this.spa.details.focusOnAside);

      this.#lastScroller = this.#sectionsScroller;
    }

    #initEntriesScroller = () => {
      const what = {
        name: `${this.name} entries`,
        base: this.sections.item,
        selectors: [
          [
            // Most entries
            'ul[class*="is-card"] > li',
            // Random bits
            '[class*="--vertical"]' +
              ` > *[class*="${this.ctor.#addon}"]:not([class*="is-card"])`,
            '[class*="--vertical"]' +
              ` > * > div[class*="${this.ctor.#addon}"]`,
            // Footer
            'div[class*="footer-action"]',
          ].join(','),
        ],
      };

      const how = {
        uidCallback: this.#uniqueEntriesIdentifier,
        classes: [
          LinkedIn.scrollerSecondaryClassName,
          this.scrollerClassName,
        ],
        autoActivate: true,
        snapToTop: false,
      };

      this.#entriesScroller = new NH.nav.Scroller(what, how);
      this.#entriesScroller.dispatcher
        .on('changed', this.#onEntriesChanged)
        .on('out-of-range', this.#returnToSections);
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueSectionsIdentifier = (scroller, element) => {
      const me = this.#uniqueSectionsIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const h2 = LinkedIn.h2(element);

      if (h2) {
        content = h2;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueEntriesIdentifier = (scroller, element) => {
      const me = this.#uniqueEntriesIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const href = element.querySelector('a')?.href;
      const classes = element.classList
        .values()
        .filter(x => x.startsWith(this.ctor.#addon))
        .filter(x => !x.endsWith('__item'))
        .toArray()
        .join(',');

      if (classes) {
        content = classes;
      }
      if (href) {
        const url = new URL(href);
        if (url.search) {
          this.logger.log('href', url.search);
        } else {
          content = url.pathname;
        }
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    #onSectionsChanged = () => {
      this.#resetEntries();
      this.#lastScroller = this.sections;
    }

    #resetEntries = () => {
      this.#entriesScroller?.destroy();
      this.#entriesScroller = null;
      this.entries;
    }

    #onEntriesChanged = () => {
      this.#lastScroller = this.entries;
    }

    #returnToSections = () => {
      this.sections.item = this.sections.item;
    }

  }

  /**
   * Class for handling the Content analytics page.
   *
   * @extends module:linkedin-tool~Page
   */
  class AnalyticsCreatorContent extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        name: 'Content analytics',
        pathname: '/analytics/creator/content/',
        readySelector: LinkedIn.selectorIsPageReady,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
        .setShortName(this.name)
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get entries() {
      if (!this.#entriesScroller && this.sections.item) {
        this.#initEntriesScroller();
      }

      return this.#entriesScroller;
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get sections() {
      return this.#sectionsScroller;
    }

    nextSection = new NH.nav.Shortcut(
      'j',
      'Next section',
      () => {
        this.#cautiousSectionsMove('next');
      }
    );

    prevSection = new NH.nav.Shortcut(
      'k',
      'Previous section',
      () => {
        this.#cautiousSectionsMove('prev');
      }
    );

    nextEntry = new NH.nav.Shortcut(
      'n',
      'Next entry',
      () => {
        this.entries?.next();
      }
    );

    prevEntry = new NH.nav.Shortcut(
      'p',
      'Previous entry',
      () => {
        this.entries?.prev();
      }
    );

    firstItem = new NH.nav.Shortcut(
      '<',
      'Go to first section or entry',
      () => {
        this.#lastScroller.first();
      }
    );

    lastItem = new NH.nav.Shortcut(
      '>',
      'Go to last section or entry',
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

    #entriesScroller
    #lastScroller
    #sectionsScroller

    #initScrollers = () => {
      this.initNavbarAndFriendsStyleService();
      this.#initSectionsScroller();
    }

    #initSectionsScroller = () => {
      const what = {
        name: `${this.name} sections`,
        containerItems: [
          {
            container: LinkedIn.selectorIsPrimaryContent,
            items: [
              // Simple sector
              '[data-testid="lazy-column"] > div > div',
            ].join(','),
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueSectionsIdentifier,
        classes: [
          LinkedIn.scrollerPrimaryClassName,
          this.scrollerClassName,
        ],
        snapToTop: true,
      };

      this.#sectionsScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#sectionsScroller);
      this.#sectionsScroller.dispatcher
        .on('changed', this.#onSectionsChanged)
        .on('out-of-range', this.#onSectionsOutOfRange);

      this.#lastScroller = this.#sectionsScroller;
    }

    #onSectionsChanged = () => {
      this.#resetEntries();
      this.#lastScroller = this.sections;
    }

    /**
     * @method
     * @implements {NexusHoratio.base.Dispatcher~Handler}
     * @param {string} type - Event type.
     * @param {NexusHoratio.nav.Scroller~Event} evt - Data sent along with
     * event.
     */
    #onSectionsOutOfRange = (type, evt) => {
      if (evt.delta < 0) {
        this.spa.details.focusOnSidebar();
      } else {
        this.spa.details.focusOnAside();
      }
    }

    #initEntriesScroller = () => {  // eslint-disable-line max-lines-per-function
      const me = this.#initEntriesScroller.name;
      this.logger.entered(me, this.sections.itemUid);

      // Each section has a different layout, so finding the best selectors
      // for each can be tricky.
      const section = this.sections.item;
      const uid = this.sections.itemUid;
      let selector = ':scope > div' +
          ' > div:not(:has(> div > div > div > button))';

      // First do the ones with UIDs not likely to be translated.
      if (uid === 'post_performance_card_table') {
        selector = [
          // Rows
          'tbody > tr',
          // Section footer
          'div[id] > div > div > a > span',
        ].join(',');
      } else if (uid === 'demographicsFeatureCA') {
        // So far have only seen the "Demographics not available yet" variant
        selector = 'div[id] > div';
      } else if (section.querySelector('h1')) {
        // Content analytics
        selector = 'div:has(> h1)';
      } else if (section.querySelector('[role="button"]')) {
        // Content performance (matched the *Impressions* button)
        selector = ':scope > div > div > div' +
          ' > div:not(:has(> div > button))';
      } else if (section.querySelector('#topPostFeature')) {
        // Top performing posts
        selector = 'div:has(> a[href*="/analytics"])';
      } else if (section.querySelector('button')) {
        // Discover and Engagement sections
        selector = ':scope > div > div > div:not(:has(> div > div > button))';
      }

      const what = {
        name: `${this.name} entries`,
        base: section,
        selectors: [selector],
      };

      const how = {
        uidCallback: this.#uniqueEntriesIdentifier,
        classes: [
          LinkedIn.scrollerSecondaryClassName,
          this.scrollerClassName,
        ],
        autoActivate: true,
        snapToTop: false,
      };

      this.#entriesScroller = new NH.nav.Scroller(what, how);
      this.#entriesScroller.dispatcher
        .on('changed', this.#onEntriesChanged)
        .on('out-of-range', this.#returnToSections);

      this.logger.leaving(me, selector);
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueSectionsIdentifier = (scroller, element) => {
      const me = this.#uniqueSectionsIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const p = element.querySelector('p');
      const h1 = LinkedIn.h1(element);
      const divIds = element.querySelectorAll('div[id]');

      if (p) {
        content = scroller.defaultUid(p);
      }
      if (h1) {
        content = h1;
      }
      if (divIds.length === 1) {
        content = divIds[0].id;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    /**
     * A hack to dismiss a chart's selected point.
     *
     * If a chart's point has been selected (either via tabbing or secondary
     * scroller), it becomes sticky.  The removal of the border seems to
     * trigger some handler that, after a delay, will move focus to the point.
     * This not only moves the focus to a different section, but can also
     * cause scrolling.
     *
     * @param {string} method - Which method on `this.sections` to call.
     */
    #cautiousSectionsMove = (method) => {
      const point = this.sections.item
        ?.querySelector('.highcharts-point-hover');
      if (point) {
        point.dispatchEvent(
          new KeyboardEvent('keydown', {keyCode: 9, bubbles: true})
        );
      }
      this.sections[method]();
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueEntriesIdentifier = (scroller, element) => {
      const me = this.#uniqueEntriesIdentifier.name;
      this.logger.entered(me, element);

      let content = '';

      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    #resetEntries = () => {
      this.#entriesScroller?.destroy();
      this.#entriesScroller = null;
      this.entries;
    }

    #onEntriesChanged = () => {
      this.#lastScroller = this.entries;
    }

    #returnToSections = () => {
      this.sections.item = this.sections.item;
    }

  }

  /**
   * Class for handling the Events page.
   *
   * @extends module:linkedin-tool~Page
   */
  class Events extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        pathname: '/events/',
        readySelector: LinkedIn.selectorIsPageReady,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get collections() {
      return this.#collectionsScroller;
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get events() {
      if (!this.#eventsScroller && this.collections.item) {
        this.#initEventsScroller();
      }

      return this.#eventsScroller;
    }

    nextCollection = new NH.nav.Shortcut(
      'j',
      'Next collection of entries',
      () => {
        this.collections.next();
      }
    );

    prevCollection = new NH.nav.Shortcut(
      'k',
      'Previous collection of entries',
      () => {
        this.collections.prev();
      }
    );

    nextEvent = new NH.nav.Shortcut(
      'n',
      'Next entry in collection',
      () => {
        this.events?.next();
      }
    );

    prevEvent = new NH.nav.Shortcut(
      'p',
      'Previous entry in collection',
      () => {
        this.events?.prev();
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

    shareItem = new NH.nav.Shortcut(
      'S',
      'Share the current item, if available',
      () => {
        const me = this.shareItem.name;
        const item = this.events?.item;
        this.logger.entered(me, item);

        let rc = null;

        if (item) {
          rc = NH.web.clickElement(item, ['button:has(svg[id^="share"])']);
        }

        this.logger.leaving(me, rc);
      }
    );

    #collectionsScroller
    #eventsScroller
    #lastScroller

    #initScrollers = () => {
      this.initNavbarAndFriendsStyleService();
      this.#initCollectionsScroller();
    }

    #initCollectionsScroller = () => {
      const what = {
        name: `${this.name} collections`,
        containerItems: [
          {
            container: LinkedIn.selectorIsPrimaryContent,
            items: [
              // Events card
              ':scope > div > div > div > div:not([id])',
              // Rest
              ':scope > div > div > div > div[id] > div > div > div > div',
            ].join(','),
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueCollectionsIdentifier,
        classes: [
          LinkedIn.scrollerPrimaryClassName,
          this.scrollerClassName,
        ],
        snapToTop: true,
      };

      this.#collectionsScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#collectionsScroller);

      this.#collectionsScroller.dispatcher
        .on('changed', this.#onCollectionsChanged);

      this.#lastScroller = this.#collectionsScroller;
    }

    #initEventsScroller = () => {
      const what = {
        name: `${this.name} events`,
        base: this.collections.item,
        selectors: [
          [
            // Events buttons container
            ':scope > div > div > p ~ div',
            // Your events
            ':scope > div > div > div > div > div' +
              ' > div[data-display-contents] > a',
            // Your events "Show all" footer
            ':scope > div > div > div > a[href*="/all-events/"]',
            // Actual events
            ':scope > div > div > div > div > div > div',
            // Common "Show more"/"Show less" footer
            'button:has(> span > span)',
          ].join(','),
        ],
      };

      const how = {
        uidCallback: this.#uniqueEventsIdentifier,
        classes: [
          LinkedIn.scrollerSecondaryClassName,
          this.scrollerClassName,
        ],
        autoActivate: true,
        snapToTop: false,
      };

      this.#eventsScroller = new NH.nav.Scroller(what, how);
      this.#eventsScroller.dispatcher
        .on('changed', this.#onEventsChanged)
        .on('out-of-range', this.#returnToCollections);
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueCollectionsIdentifier = (scroller, element) => {
      const me = this.#uniqueCollectionsIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const p = element.querySelector('div > div > p');

      if (p) {
        content = scroller.defaultUid(p);
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueEventsIdentifier = (scroller, element) => {
      const me = this.#uniqueEventsIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const eventHref = element.querySelector('a[href*="/events/"]')?.href;
      const selfHref = element.href;

      if (eventHref) {
        content = new URL(eventHref).pathname;
      }
      if (selfHref) {
        content = new URL(selfHref).pathname;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    #resetEvents = () => {
      this.#eventsScroller?.destroy();
      this.#eventsScroller = null;
      this.events;
    }

    #onEventsChanged = () => {
      this.events?.item?.classList.remove('artdeco-card');
      this.#lastScroller = this.events;
    }

    #returnToCollections = () => {
      this.collections.item = this.collections.item;
    }

    #onCollectionsChanged = () => {
      this.#resetEvents();
      this.#lastScroller = this.collections;
    }

  }

  /**
   * Class for handling views a specific event.
   *
   * @extends module:linkedin-tool~Page
   */
  class EventView extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        // eslint-disable-next-line prefer-regex-literals
        pathname: RegExp('^/events/\\d*/', 'u'),
        readySelector: LinkedIn.selectorIsPageReady,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get entries() {
      if (!this.#entriesScroller && this.sections.item) {
        this.#initEntriesScroller();
      }

      return this.#entriesScroller;
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get sections() {
      return this.#sectionsScroller;
    }

    nextSection = new NH.nav.Shortcut(
      'j',
      'Next section',
      () => {
        this.sections.next();
      }
    );

    prevSection = new NH.nav.Shortcut(
      'k',
      'Previous section',
      () => {
        this.sections.prev();
      }
    );

    nextEntry = new NH.nav.Shortcut(
      'n',
      'Next entry in a section',
      () => {
        this.entries?.next();
      }
    );

    prevEntry = new NH.nav.Shortcut(
      'p',
      'Previous entry in a section',
      () => {
        this.entries?.prev();
      }
    );

    firstItem = new NH.nav.Shortcut(
      '<',
      'Go to the first section or entry',
      () => {
        this.#lastScroller.first();
      }
    );

    lastItem = new NH.nav.Shortcut(
      '>',
      'Go to the last section or entry',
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

    showComments = new NH.nav.Shortcut(
      'c',
      'Show more comments (pre-load them)',
      () => {
        const el = this.sections.item;
        NH.web.clickElement(
          el, [`${this.#selectorLoadMoreComments} [role="button"]`]
        );
      }
    );

    showMore = new NH.nav.Shortcut(
      'm',
      'Show more of current item (perhaps with toggling)',
      () => {
        const el = this.#lastScroller.item;
        NH.web.clickElement(
          el, ['[data-testid="expandable-text-button"]']
        );
      }
    );

    openMeatballMenu = new NH.nav.Shortcut(
      '=',
      'Open the <button>⋯</button> menu',
      () => {
        this.openCommonMenu(this.#lastScroller?.item);
      }
    );

    #container
    #entriesScroller
    #entriesScrollerConfigs = new Map();
    #lastScroller
    #sectionsScroller
    #selectorLoadMoreComments = `[${CKEY}*="replaceableLoadMoreComments"]`;
    #selectorTopcard = ':scope > div > div > div > div > div:first-child';
    #uidCommentRE =
    /^(?:replaceableComment_urn:li:comment:\()?(?<body>.*)\)/u;

    #initScrollers = () => {
      this.#initEntriesScrollerConfigs();
      this.initNavbarAndFriendsStyleService();
      this.#initSectionsScroller();
    }

    #initEntriesScrollerConfigs = () => {
      this.#entriesScrollerConfigs.set(
        'top-card', {
          uidCallback: this.#uniqueEntriesIdTopcard,
          selectors: [
            [
              ':scope > div > div > div',
              ':scope > div > div > div[data-display-contents] > *',
            ].join(','),
          ],
        }
      );
      this.#entriesScrollerConfigs.set(
        'about-event', {
          uidCallback: this.#uniqueSectionIdentifier,
          selectors: ['h2 ~ *'],
        }
      );
      this.#entriesScrollerConfigs.set(
        'live-speaker-list', {
          uidCallback: this.#uniqueEntriesIdSpeaker,
          selectors: ['h2 ~ div > div'],
        }
      );
      this.#entriesScrollerConfigs.set(
        'event-post', {
          uidCallback: this.#uniqueEntriesIdPost,
          selectors: [
            // Sort drop-down
            `[${CKEY}^="commentsSectionContainer"]` +
              ' > div:has(> div[role="button"])',
            // Comments
            '[data-component-type="LazyColumn"] > div',
            // Load more comments
            this.#selectorLoadMoreComments,
          ],
        }
      );
      this.#entriesScrollerConfigs.set(
        'default', {
          uidCallback: this.#uniqueSectionIdentifier,
          selectors: [':scope > *'],
        }
      );
    }

    #initEntriesScroller = () => {
      const me = this.#initEntriesScroller.name;
      this.logger.entered(me, 'current section', this.sections.itemUid);

      let key = this.sections.itemUid;
      if (key.startsWith(COHORTS)) {
        key = COHORTS;
      }
      const config = this.#entriesScrollerConfigs.get(key) ??
            this.#entriesScrollerConfigs.get('default');
      this.logger.log('config', config);

      const what = {
        name: `${this.name} entries`,
        base: this.sections.item,
        selectors: config.selectors,
      };

      const how = {
        uidCallback: config.uidCallback,
        classes: [
          LinkedIn.scrollerSecondaryClassName,
          this.scrollerClassName,
        ],
        autoActivate: true,
        snapToTop: false,
      };

      this.#entriesScroller = new NH.nav.Scroller(what, how);
      this.#entriesScroller.dispatcher
        .on('changed', this.#onEntriesChanged)
        .on('out-of-range', this.#returnToSections);

      this.logger.leaving(me);
    }

    #initSectionsScroller = () => {
      const what = {
        name: `${this.name} sections`,
        containerItems: [
          {
            container: LinkedIn.selectorIsPrimaryContent,
            items: [
              // Top card
              this.#selectorTopcard,
              // Everything else
              ':scope > div > div > div > div > div:not(:first-child) > div',
            ].join(','),
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueSectionIdentifier,
        classes: [
          LinkedIn.scrollerPrimaryClassName,
          this.scrollerClassName,
        ],
        snapToTop: true,
        watchForClicks: false,
      };

      this.#sectionsScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#sectionsScroller);
      this.#sectionsScroller.dispatcher
        .on('activated', this.#onSectionsActivated)
        .on('changed', this.#onSectionsChanged);

      this.#lastScroller = this.sections;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueSectionIdentifier = (scroller, element) => {  // eslint-disable-line max-statements
      const me = this.#uniqueSectionIdentifier.name;
      this.logger.entered(me, element);

      let mode = '';
      let content = '';
      const hintTopcard = this.#container.querySelector(this.#selectorTopcard)
        .isSameNode(element);
      const hintPerson = element.querySelector('a[href*="/in/"]');
      const hintEvent = element.querySelector(
        ':scope > div > div > div[id*="EVENT"]'
      );
      const h2 = LinkedIn.h2(element);

      if (h2) {
        if (hintPerson) {
          content = 'live-speaker-list';
        } else {
          content = 'about-event';
        }
      }
      if (hintEvent) {
        content = 'event-post';
      }
      if (hintTopcard) {
        content = 'top-card';
      }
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

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueEntriesIdTopcard = (scroller, element) => {  // eslint-disable-line max-statements
      const me = this.#uniqueEntriesIdTopcard.name;
      this.logger.entered(me, element);

      let mode = '';
      let content = '';

      // Mostly the video, which seems to have a stable id.
      const id = element.querySelector('[id]:not([id*="-"])')?.id;
      const a = element.matches('a') ? element : element.querySelector('a');
      const src = element.querySelector('[src]')?.src;

      if (src) {
        mode = 'src';
        content = new URL(src).pathname;
      }
      if (a) {
        mode = 'href';
        content = new URL(a.href).pathname;
      }
      if (id) {
        mode = 'id';
        content = id;
      }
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

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueEntriesIdSpeaker = (scroller, element) => {
      const me = this.#uniqueEntriesIdSpeaker.name;
      this.logger.entered(me, element);

      let mode = '';
      let content = '';
      const a = element.querySelector('a');

      if (a) {
        mode = 'href';
        content = new URL(a.href).pathname;
      }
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

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueEntriesIdPost = (scroller, element) => {  // eslint-disable-line max-statements
      const me = this.#uniqueEntriesIdPost.name;
      this.logger.entered(me, element);

      let mode = '';
      let content = '';
      const commentsOrder = element.querySelector('svg[id^="caret-down"]');
      const loadMoreComments = element.matches(
        '[id*="replaceableLoadMoreComments"]'
      );
      const urn = element.querySelector('[id^="replaceableComment_urn"]')?.id;
      const groups = this.#uidCommentRE.exec(urn)?.groups;

      if (loadMoreComments) {
        content = 'load-more-comments';
      }
      if (commentsOrder) {
        content = 'comments-order';
      }
      if (groups) {
        mode = 'urn';
        content = groups.body;
      }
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

    #onSectionsActivated = () => {
      this.#container = document.querySelector(
        LinkedIn.selectorIsPrimaryContent
      );
    }

    #onSectionsChanged = () => {
      this.#resetEntries();
      this.#lastScroller = this.sections;
    }

    #resetEntries = () => {
      this.#entriesScroller?.destroy();
      this.#entriesScroller = null;
      this.entries;
    }

    #onEntriesChanged = () => {
      this.#lastScroller = this.entries;
      if (this.entries?.itemUid === 'navigation-container') {
        this.entries.item.querySelector('[aria-selected="true"]')
          ?.focus();
      }
    }

    #returnToSections = () => {
      this.sections.item = this.sections.item;
    }

  }

  /**
   * Class for handling the Search Results: People page.
   *
   * @extends module:linkedin-tool~Page
   */
  class SearchResultsPeople extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        name: 'Search Results: People',
        pathname: '/search/results/people/?',
        readySelector: LinkedIn.selectorIsPageReady,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.TWO);

      this.addService(VMKeyboardService)
        .setShortName(this.name)
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get paginator() {
      return this.#paginatorScroller;
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get results() {
      return this.#resultsScroller;
    }

    nextResult = new NH.nav.Shortcut(
      'j',
      'Next result',
      () => {
        this.results.next();
      }
    );

    prevResult = new NH.nav.Shortcut(
      'k',
      'Previous result',
      () => {
        this.results.prev();
      }
    );

    nextResultsPage = new NH.nav.Shortcut(
      'N',
      'Next results page',
      () => {
        this.paginator.next();
      }
    );

    prevResultsPage = new NH.nav.Shortcut(
      'P',
      'Previous results page',
      () => {
        this.paginator.prev();
      }
    );

    firstItem = new NH.nav.Shortcut(
      '<',
      'Go to the first item',
      () => {
        this.#lastScroller.first();
      }
    );

    lastItem = new NH.nav.Shortcut(
      '>',
      'Go to the last item',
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

    engageIndividual = new NH.nav.Shortcut(
      'E',
      'Engage with an individual in the Networking view' +
        ' (Message, Follow, Connect)',
      () => {
        // This could be an actual button or a button shaped link.
        NH.web.clickElement(this.results.item,
          [`[${CKEY}^="SearchResults"] [aria-label][${CKEY}]`]);
      }
    );

    gotoFilter = new NH.nav.Shortcut(
      'F',
      'Move focus to the search filters',
      () => {
        const element = document.querySelector(
          `[${CKEY}="SearchResults_SearchResultsFilterBar"] [role="button"]`
        );
        NH.web.focusOnElement(element);
      }
    );

    #lastScroller
    #paginatorScroller
    #paginatorScrollerContainerSelector =
      `${LinkedIn.selectorIsPrimaryContent}` +
      ' ul[data-testid="pagination-controls-list"]';

    #resultsScroller
    #resultsScrollerContainerSelector =
      `${LinkedIn.selectorIsPrimaryContent}` +
      ' [data-testid="lazy-column"]';

    #initScrollers = () => {
      this.initNavbarAndFriendsStyleService();
      this.#initPaginatorScroller();
      this.#initResultsScroller();
    }

    #initPaginatorScroller = () => {
      const what = {
        name: `${this.name} paginator`,
        containerItems: [
          {
            container: this.#paginatorScrollerContainerSelector,
            items: ':scope > li',
          },
        ],
      };

      const how = {
        uidCallback: this.#uniquePaginatorIdentifier,
        classes: [LinkedIn.scrollerSecondaryClassName],
        snapToTop: false,
        containerTimeout: 1000,
      };

      this.#paginatorScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#paginatorScroller);
      this.#paginatorScroller.dispatcher
        .on('activated', this.#onPaginatorActivated)
        .on('changed', this.#onPaginatorChanged);
    }

    #initResultsScroller = () => {
      const what = {
        name: `${this.name} cards`,
        containerItems: [
          {
            container: this.#resultsScrollerContainerSelector,
            items: '[role="listitem"]',
          },
        ],
      };

      const how = {
        uidCallback: this.#uniqueResultsIdentifier,
        classes: [
          LinkedIn.scrollerPrimaryClassName,
          this.scrollerClassName,
        ],
        snapToTop: true,
      };

      this.#resultsScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#resultsScroller);
      this.#resultsScroller.dispatcher
        .on('changed', this.#onResultsChanged);

      this.#lastScroller = this.#resultsScroller;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniquePaginatorIdentifier = (scroller, element) => {
      const me = this.#uniquePaginatorIdentifier.name;
      this.logger.entered(me, element);

      const content = scroller.defaultUid(element);

      this.logger.leaving(me, content);
      return content;
    }

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueResultsIdentifier = (scroller, element) => {
      const me = this.#uniqueResultsIdentifier.name;
      this.logger.entered(me, element);

      let content = '';
      const anchor = element.querySelector('a')?.href;

      if (anchor) {
        content = new URL(anchor).pathname;
      }
      if (!content) {
        content = scroller.defaultUid(element);
      }

      this.logger.leaving(me, content);
      return content;
    }

    #onPaginatorActivated = async () => {
      const me = this.#onPaginatorActivated.name;
      this.logger.entered(me);

      try {
        const container = document.querySelector(
          this.#resultsScrollerContainerSelector
        );
        const scrollTop = container?.scrollTop;
        const timeout = 2000;
        const item = await NH.web.waitForSelector(
          `${this.#paginatorScrollerContainerSelector} > li` +
            ' > [aria-current="true"]',
          timeout
        );
        this.paginator.goto(item);

        // The goto() moved us, so go back.
        container?.scrollTo({top: scrollTop});
      } catch (e) {
        this.logger.log('Results paginator not found, staying put');
      }

      this.logger.leaving(me);
    }

    #onPaginatorChanged = () => {
      this.#lastScroller = this.paginator;
    }

    #onResultsChanged = () => {
      this.#lastScroller = this.results;
    }

  }

  /**
   * Class for handling Suggestions for you: Follow Page.
   *
   * @extends module:linkedin-tool~Page
   */
  class SuggestionsForYouFollowPage extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {
      super({
        spa: spa,
        name: 'Suggestions for you: Follow Page',
        pathname: '/suggested-for-you/follow-page/',
        readySelector: LinkedIn.pageReadySelector,
      });

      this.addService(LinkedInStyleService)
        .addStyles(LinkedIn.Style.ONE);

      this.addService(VMKeyboardService)
        .setShortName(this.name)
        .addInstance(this);

      this.#initScrollers();
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get primary() {
      return this.#primaryScroller;
    }

    /** @type {NexusHoratio.nav.Scroller} */
    get secondary() {
      if (!this.#secondaryScroller && this.primary.item) {
        this.#initSecondaryScroller();
      }

      return this.#secondaryScroller;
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

    nextNestedItem = new NH.nav.Shortcut(
      'n',
      'Next nested item',
      () => {
        this.secondary?.next();
      }
    );

    prevNestedItem = new NH.nav.Shortcut(
      'p',
      'Previous nested item',
      () => {
        this.secondary?.prev();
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
    #secondaryScroller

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
              // First item
              ':scope > div > div > section',
              // Rest
              ':scope > div > div > div > section',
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
        snapToTop: true,
      };

      this.#primaryScroller = new NH.nav.Scroller(what, how);
      this.addService(NH.nav.ScrollerService)
        .setScroller(this.#primaryScroller);
      this.#primaryScroller.dispatcher
        .on('changed', this.#onPrimaryChanged)
        .on('out-of-range', this.spa.details.focusOnAside);
    }

    #initSecondaryScroller = () => {
      const what = {
        name: `${this.name} secondary`,
        base: this.primary.item,
        selectors: [
          [
            // Might be interested in
            ':scope > main > div',
            // Recent posts
            ':scope > div > ul > li > section',
            ':scope > div > ul > li > div > section',
          ].join(','),
        ],
      };

      const how = {
        uidCallback: this.#uniqueSecondaryIdentifier,
        classes: [
          LinkedIn.scrollerSecondaryClassName,
          this.scrollerClassName,
        ],
        autoActivate: true,
        snapToTop: false,
      };

      this.#secondaryScroller = new NH.nav.Scroller(what, how);
      this.#secondaryScroller.dispatcher
        .on('changed', this.#onSecondaryChanged)
        .on('out-of-range', this.#returnToPrimary);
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
      const h1 = LinkedIn.h1(element);
      const h2 = LinkedIn.h2(element);

      if (h2) {
        mode = 'h2';
        content = h2;
      }
      if (h1) {
        mode = 'h1';
        content = h1;
      }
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

    /**
     * @method
     * @implements {NexusHoratio.nav.Scroller~uidCallback}
     * @param {NexusHoratio.nav.Scroller} scroller - The calling {@link
     * NexusHoratio.nav.Scroller Scroller} instance.
     * @param {external:Element} element - Element to examine.
     * @returns {string} A value unique to this element.
     */
    #uniqueSecondaryIdentifier = (scroller, element) => {
      const me = this.#uniqueSecondaryIdentifier.name;
      this.logger.entered(me, element);

      let mode = '';
      let content = '';
      const href = element.querySelector('a')?.href;
      const urn = element.querySelector('[data-urn]')?.dataset.urn;
      this.logger.log('urn', urn);

      if (href) {
        mode = 'href';
        content = new URL(href).pathname;
      }
      if (urn) {
        mode = 'urn';
        content = urn;
      }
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

    #onPrimaryChanged = () => {
      this.#resetSecondary();
      this.#lastScroller = this.primary;
    }

    #resetSecondary = () => {
      this.#secondaryScroller?.destroy();
      this.#secondaryScroller = null;
      this.secondary;
    }

    #onSecondaryChanged = () => {
      this.#lastScroller = this.secondary;
    }

    #returnToPrimary = () => {
      this.primary.item = this.primary.item;
    }

  }

  /**
   * Class for tracking pages to support.
   *
   * @extends module:linkedin-tool~Page
   */
  class PagesToDo extends Page {

    /**
     * @param {NexusHoratio.spa.SPA} spa - SPA instance that manages this
     * {@link module:linkedin-tool~Page Page}.
     */
    constructor(spa) {  // eslint-disable-line max-lines-per-function
      const URLs = [

        /**
         * @todo [(#256)](https://github.com/nexushoratio/userscripts/issues/256)
         * Support **Verify** page
         */
        '/verify/',

        /**
         * @todo [(#265)](https://github.com/nexushoratio/userscripts/issues/265)
         * Support **Post analytics** Page
         */
        '/analytics/post-summary/[^/]*/',

        /**
         * @todo [(#266)](https://github.com/nexushoratio/userscripts/issues/266)
         * Support **Company** Page
         */
        '/company/[^/]*/',

        /**
         * @todo [(#360)](https://github.com/nexushoratio/userscripts/issues/360)
         * Support **SearchResultsAll** page
         */
        '/search/results/all/?',
        '/search/results/',

        /**
         * @todo [(#386)](https://github.com/nexushoratio/userscripts/issues/386)
         * Support **Games** pages
         */
        '/games/.*/?',

        /**
         * @todo [(#408)](https://github.com/nexushoratio/userscripts/issues/408)
         * Support **Connections** page
         */
        '/mynetwork/invite-connect/connections/?',

        /**
         * @todo [(#418)](https://github.com/nexushoratio/userscripts/issues/418)
         * Support **Manage Event** page
         */
        '/event/manage/[^/]*/',

        /**
         * @todo [(#422)](https://github.com/nexushoratio/userscripts/issues/422)
         * Support **Jobs Search Results** page
         */
        '/jobs/search-results/?[^/]*',

        /**
         * @todo [(#428)](https://github.com/nexushoratio/userscripts/issues/428)
         * Support **Profile Viewers** page
         */
        '/analytics/profile-views/?',

        /**
         * @todo [(#437)](https://github.com/nexushoratio/userscripts/issues/437)
         * Support **Recruiter Views** page
         */
        '/analytics/recruiter-views/.*',

        /**
         * @todo [(#438)](https://github.com/nexushoratio/userscripts/issues/438)
         * Support **Profile key skill suggestions** page
         */
        '/analytics/profile-key-skills/',

        /**
         * @todo [(#439)](https://github.com/nexushoratio/userscripts/issues/439)
         * Support **Explorer Career Insights** page
         */
        '/explore-career-insights/',

        /**
         * @todo [(#440)](https://github.com/nexushoratio/userscripts/issues/440)
         * Support **Resumes and application data** page
         */
        '/jobs/application-settings/',

        /**
         * @todo [(#443)](https://github.com/nexushoratio/userscripts/issues/443)
         * Support **Manage events** page
         */
        '/event-manager/.*',

        /**
         * @todo [(#446)](https://github.com/nexushoratio/userscripts/issues/446)
         * Support **Creator Dashboard: Content** page
         */
        '/creator/grow/content/',

        /**
         * @todo [(#447)](https://github.com/nexushoratio/userscripts/issues/447)
         * Support **Creator: Monetization** page
         */
        '/creator/monetization/',

        /**
         * @todo [(#448)](https://github.com/nexushoratio/userscripts/issues/448)
         * Support **Analytics: Audience** page
         */
        '/analytics/creator/audience/',

        /**
         * @todo [(#460)](https://github.com/nexushoratio/userscripts/issues/460)
         * Support **Events Admin** page
         */
        '/events-admin/',

        /**
         * @todo [(#461)](https://github.com/nexushoratio/userscripts/issues/461)
         * Support **All events** page
         */
        '/events/all-events/',
      ].map(x => `(${x})`)
        .join('|');
      super({
        spa: spa,
        pathname: RegExp(`^(${URLs})$`, 'u'),
      });
    }

  }

  NH.xunit.testing.run();

  const linkedIn = new LinkedIn();

  await linkedIn.ready;
  log.log('proceeding...');

  const spa = new NH.spa.SPA(linkedIn);
  if (litOptions.enableWatchPage) {
    spa.register(NH.spa.WatchPage);
  }
  spa.register(Feed);
  spa.register(PostView);
  spa.register(MyNetwork);
  spa.register(InvitationManager);
  spa.register(ManageEvents);
  spa.register(Jobs);
  spa.register(JobsCollections);
  spa.register(JobView);
  spa.register(JobTracker);
  spa.register(Messaging);
  spa.register(Notifications);
  spa.register(Profile);
  spa.register(SavedPostsAndArticles);
  spa.register(CreatorDashboardPerformance);
  spa.register(AnalyticsSearchAppearances);
  spa.register(AnalyticsCreatorContent);
  spa.register(Events);
  spa.register(EventView);
  spa.register(SearchResultsPeople);
  spa.register(SuggestionsForYouFollowPage);
  spa.register(PagesToDo);

  // Registering Global last ensures we check for an unsupported page at least
  // once.
  linkedIn.registrationComplete = true;
  spa.register(Global);

  log.log('Initialization successful.');

})();
