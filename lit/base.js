// ==UserScript==
// ==UserLibrary==
// @name        LIT_base
// @description A base library for LIT specific code.
// @version     0.1
// @author      Mike Castle
// @license     GPL-3.0-or-later; https://www.gnu.org/licenses/gpl-3.0-standalone.html
// @homepageURL https://github.com/nexushoratio/userscripts
// @supportURL  https://github.com/nexushoratio/userscripts/issues
// ==/UserLibrary==
// ==/UserScript==

/**
 * The namespace contains code specific to the [LinkedIn
 * Tool](https://github.com/nexushoratio/userscripts/blob/main/linkedin-tool.md)
 * userscript.
 * @namespace LinkedInTool
 */
window.LinkedInTool ??= {};

/**
 * A base library for LIT specific code.
 *
 * Depends on:
 * - {@link NexusHoratio.base}
 * @version 0.1
 * @license [GPL-3.0-or-later]{@link https://www.gnu.org/licenses/gpl-3.0-standalone.html}
 * @namespace LinkedInTool.base
 */
window.LinkedInTool.base = (function _() {
  'use strict';

  /**
   * @const {number} - Bumped per release.
   * @memberof LinkedInTool.base
   * @default
   */
  const version = 0.1;

  const NH = window.NexusHoratio.base.ensure(
    [{name: 'base', minVersion: 79}]
  );

  /**
   * @const {string} - Full application name.
   * @memberof LinkedInTool.base
   */
  const APP_LONG = GM.info.script.name;

  /**
   * @memberof LinkedInTool.base
   * @const {string} - Short application name.
   */
  const APP_SHORT = APP_LONG.split(' ')
    .at(NH.base.LAST_ITEM);

  /**
   * Encapsulate a GitHub (or similar) issue.
   *
   * @memberof LinkedInTool.base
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

  return {
    version: version,
    APP_LONG: APP_LONG,
    APP_SHORT: APP_SHORT,
    GitHubIssue: GitHubIssue,
  };

}());
