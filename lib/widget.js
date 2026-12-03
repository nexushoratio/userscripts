// ==UserScript==
// ==UserLibrary==
// @name        NH_widget
// @description Widgets for user interactions.
// @version     56
// @license     GPL-3.0-or-later; https://www.gnu.org/licenses/gpl-3.0-standalone.html
// @homepageURL https://github.com/nexushoratio/userscripts
// @supportURL  https://github.com/nexushoratio/userscripts/issues
// @match       https://www.example.com/*
// ==/UserLibrary==
// ==/UserScript==

window.NexusHoratio ??= {};

/**
 * The WEB API `Element` object.
 * @external HTMLStyleElement
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/HTMLStyleElement HTMLStyleElement}
 */

/**
 * Widgets for user interactions.
 *
 * Depends on:
 * - {@link NexusHoratio.xunit}
 * - {@link NexusHoratio.base}
 * @version 56
 * @license [GPL-3.0-or-later]{@link https://www.gnu.org/licenses/gpl-3.0-standalone.html}
 * @namespace NexusHoratio.widget
 */
window.NexusHoratio.widget = (function widget() {
  'use strict';

  /**
   * @const {number} - Bumped per release.
   * @memberof NexusHoratio.widget
   * @default
   */
  const version = 56;

  const NH = window.NexusHoratio.base.ensure([
    {name: 'xunit', minVersion: 61},
    {name: 'base', minVersion: 52},
  ]);

  /** Useful for matching in tests. */
  const HEX = '[0-9a-f]';
  const GUID = `${HEX}{8}-(${HEX}{4}-){3}${HEX}{12}`;

  /**
   * Generalized content to be rendered by a {@link NexusHoratio.widget.Widget
   * Widget}.
   *
   * @typedef {(string|external:Element|NexusHoratio.widget.Widget)} Content
   * @memberof NexusHoratio.widget~
   */

  /**
   * Base class for rendering widgets.
   *
   * Subclasses should NOT override methods here, except for constructor().
   * Instead they should register listeners for appropriate events.
   *
   * Generally, methods will fire two event verbs.  The first, in present
   * tense, will instruct what should happen (build, destroy, etc).  The
   * second, in past tense, will describe what should have happened (built,
   * destroyed, etc).  Typically, subclasses will act upon the present tense,
   * and users of the class may act upon the past tense.
   *
   * Methods should generally be able to be chained.
   *
   * If a variable holding a widget is set to a new value, the previous widget
   * should be explicitly destroyed.
   *
   * When a Widget is instantiated, it should only create a container of the
   * requested type (done in this base class).  And install any widget styles
   * it needs in order to function.  The container property can then be placed
   * into the DOM.
   *
   * If a Widget needs specific CSS to function, that CSS should be shared
   * across all instances of the Widget by using the same values in a call to
   * installStyle().  Anything used for presentation should include the
   * Widget's id as part of the style's id.
   *
   * The {@link NexusHoratio.widget.Widget#build build} method will fire
   * {@link NexusHoratio.widget.Widget#event:build build}/{@link
   * NexusHoratio.widget.Widget#event:built built} events.  Subclasses then
   * populate the container with HTML as appropriate.  Widgets should
   * generally be designed to not update the internal HTML until the event is
   * received.
   *
   * The {@link NexusHoratio.widget.Widget#destroy destroy} method will fire
   * {@link NexusHoratio.widget.Widget#event:destroy destroy}/{@link
   * NexusHoratio.widget.Widget#event:destroyed destroyed} events and also
   * clear the `innerHTML` of the container.  Subclasses are responsible for
   * any internal cleanup, such as nested Widgets.
   *
   * The {@link NexusHoratio.widget.Widget#verify verify} method will fire
   * {@link NexusHoratio.widget.Widget#event:verify verify}/{@link
   * NexusHoratio.widget.Widget#event:verified verified} events.  Subclasses
   * can handle these to validate any internal structures they need.  For
   * example, Widgets that have ARIA support can ensure appropriate attributes
   * are in place.  If a Widget fails, it should throw an {@link
   * external:Error Error} with a detailed cause.
   *
   * @memberof NexusHoratio.widget
   */
  class Widget {

    /**
     * Each subclass should take a caller provided name.
     * @param {string} instanceName - Name for this instance.
     * @param {string} element - Type of element to use for the container.
     */
    constructor(instanceName, element) {
      if (new.target === Widget) {
        throw new TypeError('Abstract class; do not instantiate directly.');
      }

      this.#name = `${this.constructor.name} ${instanceName}`;
      this.#id = NH.base.uuId(NH.base.safeId(this.name));
      this.#container = document.createElement(element);
      this.#container.id = `${this.id}-container`;
      this.#dispatcher = new NH.base.Dispatcher(...Widget.#eventTypes);
      this.#logger = new NH.base.Logger(`${this.#name}`);
      this.#visible = true;

      this.installStyle('nh-widget',
        [`.${Widget.classHidden} {display: none}`]);
    }

    /** @type {string} */
    static get classHidden() {
      return 'nh-widget-hidden';
    }

    /** @type {external:Element} */
    get container() {
      return this.#container;
    }

    /** @type {string} */
    get id() {
      return this.#id;
    }

    /** @type {NexusHoratio.base.Logger} */
    get logger() {
      return this.#logger;
    }

    /** @type {string} */
    get name() {
      return this.#name;
    }

    /** @type {boolean} */
    get visible() {
      return this.#visible;
    }

    /**
     * Materialize the contents into the container.
     *
     * Each time this is called, the Widget should repopulate the contents.
     * @fires NexusHoratio.widget.Widget#build
     * @fires NexusHoratio.widget.Widget#built
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    build() {
      this.#dispatcher.fire('build', this);
      this.verify();
      this.#dispatcher.fire('built', this);
      return this;
    }

    /**
     * Tears down internals.  E.g., any Widget that has other Widgets should
     * call their destroy() method as well.
     * @fires NexusHoratio.widget.Widget#destroy
     * @fires NexusHoratio.widget.Widget#destroyed
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    destroy() {
      this.#dispatcher.fire('destroy', this);
      this.#container.innerHTML = '';
      this.#dispatcher.fire('destroyed', this);
      return this;
    }

    /**
     * Shows the Widget by removing a CSS class.
     * @fires NexusHoratio.widget.Widget#show
     * @fires NexusHoratio.widget.Widget#showed
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    show() {
      this.verify();
      this.#dispatcher.fire('show', this);
      this.container.classList.remove(Widget.classHidden);
      this.#visible = true;
      this.#dispatcher.fire('showed', this);
      return this;
    }

    /**
     * Hides the Widget by adding a CSS class.
     * @fires NexusHoratio.widget.Widget#hide
     * @fires NexusHoratio.widget.Widget#hidden
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    hide() {
      this.#dispatcher.fire('hide', this);
      this.container.classList.add(Widget.classHidden);
      this.#visible = false;
      this.#dispatcher.fire('hidden', this);
      return this;
    }

    /**
     * Verifies a Widget's internal state.
     *
     * For example, a Widget may use this to enforce certain ARIA criteria.
     * @fires NexusHoratio.widget.Widget#verify
     * @fires NexusHoratio.widget.Widget#verified
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    verify() {
      this.#dispatcher.fire('verify', this);
      this.#dispatcher.fire('verified', this);
      return this;
    }

    /**
     * Clears the container element.
     *
     * @deprecated
     */
    clear() {
      this.logger.log('clear is deprecated');
      this.#container.innerHTML = '';
    }

    /**
     * Attach a function to an eventType.
     * @param {string} eventType - Event type to connect with.
     * @param {NexusHoratio.base.Dispatcher~Handler} func - Single argument
     * function to call.
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    on(eventType, func) {
      this.#dispatcher.on(eventType, func);
      return this;
    }

    /**
     * Remove all instances of a function registered to an eventType.
     * @param {string} eventType - Event type to disconnect from.
     * @param {NexusHoratio.base.Dispatcher~Handler} func - Function to
     * remove.
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    off(eventType, func) {
      this.#dispatcher.off(eventType, func);
      return this;
    }

    /**
     * Helper that sets an attribute to value.
     *
     * If value is null, the attribute is removed.
     * @example
     * w.attrText('aria-label', 'Information about the application.')
     * @param {string} attr - Name of the attribute.
     * @param {?string} value - Value to assign.
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    attrText(attr, value) {
      if (value === null) {
        this.container.removeAttribute(attr);
      } else {
        this.container.setAttribute(attr, value);
      }
      return this;
    }

    /**
     * Helper that sets an attribute to space separated {@link
     * external:Element Element} ids.
     *
     * This will collect the appropriate id from each value passed then assign
     * that collection to the attribute.  If any value is null, the everything
     * up to that point will be reset.  If the collection ends up being empty
     * (e.g., no values were passed or the last was null), the attribute will
     * be removed.
     * @param {string} attr - Name of the attribute.
     * @param {?NexusHoratio.widget~Content} values - Value to assign.
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    attrElements(attr, ...values) {
      const strs = [];
      for (const value of values) {
        if (value === null) {
          strs.length = 0;
        } else if (typeof value === 'string' || value instanceof String) {
          strs.push(value);
        } else if (value instanceof HTMLElement) {
          if (value.id) {
            strs.push(value.id);
          }
        } else if (value instanceof Widget) {
          if (value.container.id) {
            strs.push(value.container.id);
          }
        }
      }
      if (strs.length) {
        this.container.setAttribute(attr, strs.join(' '));
      } else {
        this.container.removeAttribute(attr);
      }
      return this;
    }

    /**
     * Install a style if not already present.
     *
     * It will NOT overwrite an existing one.
     * @param {string} id - Base to use for the style id.
     * @param {string[]} rules - CSS rules in 'selector { declarations }'.
     * @returns {external:HTMLStyleElement} Resulting style element.
     */
    installStyle(id, rules) {
      const me = this.installStyle.name;
      this.logger.entered(me, id, rules);

      const safeId = `${NH.base.safeId(id)}-style`;
      let style = document.querySelector(`#${safeId}`);
      if (!style) {
        style = document.createElement('style');
        style.id = safeId;
        style.textContent = rules.join('\n');
        document.head.append(style);
      }

      this.logger.leaving(me, style);
      return style;
    }

    /**
     * Verify the widget matches a common attribute constraint.
     *
     * Must have exactly one of `aria-labelledby` or `aria-label`.
     * @throws {Error} On validation failure.
     */
    verifyLabelledbyOrLabel = () => {
      let msg = null;
      let opts = {};

      const labelledBy = this.container.getAttribute('aria-labelledby');
      const label = this.container.getAttribute('aria-label');

      if (!labelledBy && !label) {
        msg = `${this.name} should have one of the "aria-labelledby" or` +
          ' "aria-label" attributes';
        opts = {
          cause: {
            code: NH.base.Code.INVALID_ARGUMENT,
            reason: 'MissingLabelledbyOrLabel',
            widget: this.name,
          },
        };
        throw new Error(msg, opts);
      }

      if (labelledBy && label) {
        msg = `${this.name} should not have both of the "aria-labelledby"` +
          'and "aria-label" attributes';
        opts = {
          cause: {
            code: NH.base.Code.INVALID_ARGUMENT,
            reason: 'BothLabelledbyAndLabel',
            widget: this.name,
          },
        };
        throw new Error(msg, opts);
      }
    }

    /**
     * Widget events.
     * @const {NexusHoratio.base.Dispatcher~EventType[]} - Events used by this
     * class.
     */
    static #eventTypes = [

      /** @event NexusHoratio.widget.Widget#build */
      'build',

      /** @event NexusHoratio.widget.Widget#built */
      'built',

      /** @event NexusHoratio.widget.Widget#verify */
      'verify',

      /** @event NexusHoratio.widget.Widget#verified */
      'verified',

      /** @event NexusHoratio.widget.Widget#destroy */
      'destroy',

      /** @event NexusHoratio.widget.Widget#destroyed */
      'destroyed',

      /** @event NexusHoratio.widget.Widget#show */
      'show',

      /** @event NexusHoratio.widget.Widget#showed */
      'showed',

      /** @event NexusHoratio.widget.Widget#hide */
      'hide',

      /** @event NexusHoratio.widget.Widget#hidden */
      'hidden',
    ];

    #container
    #dispatcher
    #id
    #logger
    #name
    #visible

  }

  /* eslint-disable require-jsdoc */
  class Test extends Widget {

    constructor() {
      super('test', 'section');
    }

  }
  /* eslint-enable */

  /* eslint-disable max-statements */
  /* eslint-disable no-magic-numbers */
  /* eslint-disable no-new */
  /* eslint-disable require-jsdoc */
  class WidgetTestCase extends NH.xunit.TestCase {

    testAbstract() {
      this.assertRaises(
        TypeError,
        () => {
          new Widget();
        }
      );
    }

    testProperties() {
      // Assemble
      const w = new Test();

      // Assert
      this.assertTrue(w.container instanceof HTMLElement, 'element');
      this.assertRegExp(
        w.container.id,
        RegExp(`^Test-test-${GUID}-container$`, 'u'),
        'container'
      );

      this.assertRegExp(w.id, RegExp(`^Test-test-${GUID}`, 'u'), 'id');
      this.assertTrue(w.logger instanceof NH.base.Logger, 'logger');
      this.assertEqual(w.name, 'Test test', 'name');
    }

    testSimpleEvents() {
      // Assemble
      const calls = [];
      const cb = (...rest) => {
        calls.push(rest);
      };
      const w = new Test()
        .on('build', cb)
        .on('built', cb)
        .on('verify', cb)
        .on('verified', cb)
        .on('destroy', cb)
        .on('destroyed', cb)
        .on('show', cb)
        .on('showed', cb)
        .on('hide', cb)
        .on('hidden', cb);

      // Act
      w.build()
        .show()
        .hide()
        .destroy();

      // Assert
      this.assertEqual(calls, [
        ['build', w],
        ['verify', w],
        ['verified', w],
        ['built', w],
        // Before show()
        ['verify', w],
        ['verified', w],
        ['show', w],
        ['showed', w],
        ['hide', w],
        ['hidden', w],
        ['destroy', w],
        ['destroyed', w],
      ]);
    }

    testDestroyCleans() {
      // Assemble
      const cb = (evt, wid) => {
        // Asserts via callback
        if (evt === 'destroy') {
          this.assertEqual(wid.container.children.length, 2, evt);
        }
        if (evt === 'destroyed') {
          this.assertEqual(wid.container.children.length, 0, evt);
        }
      };
      const w = new Test()
        .on('destroy', cb)
        .on('destroyed', cb);
      // XXX: Broken HTML on purpose
      w.container.innerHTML = '<p>Paragraph<p>';

      this.assertEqual(w.container.innerHTML,
        '<p>Paragraph</p><p></p>',
        'html got fixed');
      this.assertEqual(w.container.children.length, 2, 'initial count');

      // Act
      w.destroy();

      // Assert
      this.assertEqual(w.container.children.length, 0, 'post destroy count');
    }

    testHideShow() {
      // Assemble
      const w = new Test();

      this.assertTrue(w.visible, 'init vis');
      this.assertFalse(w.container.classList.contains(Widget.classHidden),
        'init class');

      w.hide();

      this.assertFalse(w.visible, 'hide vis');
      this.assertTrue(w.container.classList.contains(Widget.classHidden),
        'hide class');

      w.show();

      this.assertTrue(w.visible, 'show viz');
      this.assertFalse(w.container.classList.contains(Widget.classHidden),
        'show class');
    }

    testVerifyFails() {
      // Assemble
      const calls = [];
      const cb = (...rest) => {
        calls.push(rest);
      };
      const onVerify = () => {
        const msg = 'oopsie';
        const opts = {
          cause: {
            code: NH.base.Code.INTERNAL,
            reason: 'TestReason',
            widget: this.id,
          },
        };
        throw new Error(msg, opts);
      };
      const w = new Test()
        .on('build', cb)
        .on('verify', onVerify)
        .on('show', cb);

      // Act/Assert
      this.assertRaisesCause(
        Error,
        {
          code: NH.base.Code.INTERNAL,
          reason: 'TestReason',
          widget: this.id,
        },
        () => {
          w.build()
            .show();
        },
        'verify fails on purpose'
      );
      this.assertEqual(calls, [['build', w]], 'we made it past build');
    }

    testOnOff() {
      // Assemble
      const calls = [];
      const cb = (...rest) => {
        calls.push(rest);
      };
      const w = new Test()
        .on('build', cb)
        .on('built', cb)
        .on('destroyed', cb)
        .off('build', cb)
        .on('destroy', cb)
        .off('destroyed', cb);

      // Act
      w.build()
        .hide()
        .show()
        .destroy();

      // Assert
      this.assertEqual(calls, [
        ['built', w],
        ['destroy', w],
      ]);
    }

    testAttrText() {
      // Assemble
      const attr = 'aria-label';
      const w = new Test();

      function f() {
        return w.container.getAttribute(attr);
      }

      this.assertEqual(f(), null, 'init does not exist');

      // First value
      w.attrText(attr, 'App info.');
      this.assertEqual(f(), 'App info.', 'exists');

      // Change
      w.attrText(attr, 'Different value');
      this.assertEqual(f(), 'Different value', 'post change');

      // Empty string
      w.attrText(attr, '');
      this.assertEqual(f(), '', 'empty string');

      // Remove
      w.attrText(attr, null);
      this.assertEqual(f(), null, 'now gone');
    }

    testAttrElements() {
      const attr = 'aria-labelledby';
      const text = 'id1 id2';
      const div = document.createElement('div');
      div.id = 'div-id';
      const w = new Test();
      w.container.id = 'w-id';

      function g() {
        return w.container.getAttribute(attr);
      }

      this.assertEqual(g(), null, 'init does not exist');

      // Single value
      w.attrElements(attr, 'bob');
      this.assertEqual(g(), 'bob', 'single value');

      // Replace with spaces
      w.attrElements(attr, text);
      this.assertEqual(g(), 'id1 id2', 'spaces');

      // Remove
      w.attrElements(attr, null);
      this.assertEqual(g(), null, 'first remove');

      // Multiple values of different types
      w.attrElements(attr, text, div, w);
      this.assertEqual(g(), 'id1 id2 div-id w-id', 'everything');

      // Duplicates
      w.attrElements(attr, text, text);
      this.assertEqual(g(), 'id1 id2 id1 id2', 'duplicates');

      // Null in the middle
      w.attrElements(attr, w, null, text, null, text);
      this.assertEqual(g(), 'id1 id2', 'mid null');

      // Null at the end
      w.attrElements(attr, text, w, div, null);
      this.assertEqual(g(), null, 'end null');
    }

    testVerifyLabelledbyOrLabel() {
      // Assemble
      const w = new Test();
      w.on('verify', w.verifyLabelledbyOrLabel);

      // Assert
      this.assertRaisesCause(
        Error,
        {
          code: NH.base.Code.INVALID_ARGUMENT,
          reason: 'MissingLabelledbyOrLabel',
          widget: 'Test test',
        },
        () => {
          w.build();
        },
        'no aria attributes'
      );

      // Add labelledby
      w.attrText('aria-labelledby', 'some-element');
      this.assertNoRaises(() => {
        w.build();
      }, 'post add aria-labelledby');

      // Add label
      w.attrText('aria-label', 'some label');
      this.assertRaisesCause(
        Error,
        {
          code: NH.base.Code.INVALID_ARGUMENT,
          reason: 'BothLabelledbyAndLabel',
          widget: 'Test test',
        },
        () => {
          w.build();
        },
        'both aria attributes'
      );

      // Remove labelledby
      w.attrText('aria-labelledby', null);
      this.assertNoRaises(() => {
        w.build();
      }, 'post remove aria-labelledby');
    }

    static { this.register(); }

  }
  /* eslint-enable */

  /**
   * An adapter for raw HTML.
   *
   * Other Widgets may use this to wrap any HTML they may be handed so they do
   * not need to special case their implementation outside of construction.
   *
   * @memberof NexusHoratio.widget~
   * @extends NexusHoratio.widget.Widget
   */
  class StringAdapter extends Widget {

    /**
     * @param {string} instanceName - Name for this instance.
     * @param {string} content - Item to be adapted.
     */
    constructor(instanceName, content) {
      super(instanceName, 'content');
      this.#content = content;
      this.on('build', this.#onBuild);
    }

    #content

    #onBuild = (...rest) => {
      const me = this.#onBuild.name;
      this.logger.entered(me, rest);

      this.container.innerHTML = this.#content;

      this.logger.leaving(me);
    }

  }

  /* eslint-disable no-new-wrappers */
  /* eslint-disable require-jsdoc */
  class StringAdapterTestCase extends NH.xunit.TestCase {

    testPrimitiveString() {
      // Assemble
      let p = '<p id="bob">This is my paragraph.</p>';
      const content = new StringAdapter(this.id, p);

      // Act
      content.build();

      // Assert
      this.assertTrue(content.container instanceof HTMLUnknownElement,
        'is HTMLUnknownElement');
      this.assertTrue((/my paragraph./u).test(content.container.innerText),
        'expected text');
      this.assertEqual(content.container.firstChild.tagName, 'P', 'is para');
      this.assertEqual(content.container.firstChild.id, 'bob', 'is bob');

      // Tweak
      content.container.firstChild.id = 'joe';
      this.assertNotEqual(content.container.firstChild.id, 'bob', 'not bob');

      // Rebuild
      content.build();
      this.assertEqual(content.container.firstChild.id, 'bob', 'bob again');

      // Tweak - Not a live string
      p = '<p id="changed">New para.</p>';
      this.assertEqual(content.container.firstChild.id, 'bob', 'still bob');
    }

    testStringObject() {
      // Assemble
      const p = new String('<p id="pat">This is my paragraph.</p>');
      const content = new StringAdapter(this.id, p);

      // Act
      content.build();
      // Assert
      this.assertTrue(content.container instanceof HTMLUnknownElement,
        'is HTMLUnknownElement');
      this.assertTrue((/my paragraph./u).test(content.container.innerText),
        'expected text');
      this.assertEqual(content.container.firstChild.tagName, 'P', 'is para');
      this.assertEqual(content.container.firstChild.id, 'pat', 'is pat');
    }

    static { this.register(); }

  }
  /* eslint-enable */

  /**
   * An adapter for {@link external:Element Element}.
   *
   * Other Widgets may use this to wrap any Elements they may be handed so
   * they do not need to special case their implementation outside of
   * construction.
   *
   * @memberof NexusHoratio.widget~
   * @extends NexusHoratio.widget.Widget
   */
  class ElementAdapter extends Widget {

    /**
     * @param {string} instanceName - Name for this instance.
     * @param {external:Element} content - Item to be adapted.
     */
    constructor(instanceName, content) {
      super(instanceName, 'content');
      this.#content = content;
      this.on('build', this.#onBuild);
    }

    #content

    #onBuild = (...rest) => {
      const me = this.#onBuild.name;
      this.logger.entered(me, rest);

      this.container.replaceChildren(this.#content);

      this.logger.leaving(me);
    }

  }
  /* eslint-disable require-jsdoc */
  class ElementAdapterTestCase extends NH.xunit.TestCase {

    testElement() {
      // Assemble
      const div = document.createElement('div');
      div.id = 'pat';
      div.innerText = 'I am a div.';
      const content = new ElementAdapter(this.id, div);

      // Act
      content.build();

      // Assert
      this.assertTrue(content.container instanceof HTMLUnknownElement,
        'is HTMLUnknownElement');
      this.assertTrue((/I am a div./u).test(content.container.innerText),
        'expected text');
      this.assertEqual(content.container.firstChild.tagName, 'DIV', 'is div');
      this.assertEqual(content.container.firstChild.id, 'pat', 'is pat');

      // Tweak
      content.container.firstChild.id = 'joe';
      this.assertNotEqual(content.container.firstChild.id, 'pat', 'not pat');
      this.assertEqual(div.id, 'joe', 'demos is a live element');

      // Rebuild
      content.build();
      this.assertEqual(content.container.firstChild.id, 'joe', 'still joe');

      // Multiple times
      content.build();
      content.build();
      content.build();
      this.assertEqual(content.container.childNodes.length, 1, 'child nodes');
    }

    static { this.register(); }

  }
  /* eslint-enable */

  /**
   * Selects the best adapter to wrap the content.
   * @param {string} instanceName - Name for this instance.
   * @param {NexusHoratio.widget~Content} content - Content to be adapted.
   * @throws {TypeError} On type not handled.
   * @returns {NexusHoratio.widget.Widget} Appropriate adapter for content.
   */
  function contentWrapper(instanceName, content) {
    if (typeof content === 'string' || content instanceof String) {
      return new StringAdapter(instanceName, content);
    } else if (content instanceof HTMLElement) {
      return new ElementAdapter(instanceName, content);
    } else if (content instanceof Widget) {
      return content;
    }
    throw new TypeError(`Unknown type for "${instanceName}": ${content}`);
  }

  /* eslint-disable no-magic-numbers */
  /* eslint-disable no-new-wrappers */
  /* eslint-disable require-jsdoc */
  class ContentWrapperTestCase extends NH.xunit.TestCase {

    testPrimitiveString() {
      const x = contentWrapper(this.id, 'a string');

      this.assertTrue(x instanceof StringAdapter);
    }

    testStringObject() {
      const x = contentWrapper(this.id, new String('a string'));

      this.assertTrue(x instanceof StringAdapter);
    }

    testElement() {
      const element = document.createElement('div');
      const x = contentWrapper(this.id, element);

      this.assertTrue(x instanceof ElementAdapter);
    }

    testWidget() {
      const t = new Test();
      const x = contentWrapper(this.id, t);

      this.assertEqual(x, t);
    }

    testUnknown() {
      this.assertRaises(
        TypeError,
        () => {
          contentWrapper(this.id, null);
        },
        'null'
      );

      this.assertRaises(
        TypeError,
        () => {
          contentWrapper(this.id, 5);
        },
        'int'
      );

      this.assertRaises(
        TypeError,
        () => {
          contentWrapper(this.id, new Error('why not?'));
        },
        'error-type'
      );
    }

    static { this.register(); }

  }
  /* eslint-enable */

  /**
   * Implements the Layout pattern.
   *
   * @memberof NexusHoratio.widget
   * @extends NexusHoratio.widget.Widget
   */
  class Layout extends Widget {

    /** @param {string} instanceName - Name for this instance. */
    constructor(instanceName) {
      super(instanceName, 'div');
      this.on('build', this.#onBuild)
        .on('destroy', this.#onDestroy);
      for (const panel of Object.values(Layout.Panel)) {
        this.set(panel, '');
      }
    }

    /** @type {NexusHoratio.widget.Widget} */
    get bottom() {
      return this.#panels.get(Layout.Panel.BOTTOM);
    }

    /** @type {NexusHoratio.widget.Widget} */
    get left() {
      return this.#panels.get(Layout.Panel.LEFT);
    }

    /** @type {NexusHoratio.widget.Widget} */
    get main() {
      return this.#panels.get(Layout.Panel.MAIN);
    }

    /** @type {NexusHoratio.widget.Widget} */
    get right() {
      return this.#panels.get(Layout.Panel.RIGHT);
    }

    /** @type {NexusHoratio.widget.Widget} */
    get top() {
      return this.#panels.get(Layout.Panel.TOP);
    }

    /**
     * Set a panel for this instance.
     *
     * @param {NexusHoratio.widget.Layout.Panel} panel - Panel to set.
     * @param {NexusHoratio.widget~Content} content - Content to use.
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    set(panel, content) {
      if (!Object.values(Layout.Panel)
        .includes(panel)) {
        throw new TypeError('"panel" argument is not a Layout.Panel');
      }

      this.#panels.get(panel)
        ?.destroy();

      this.#panels.set(panel,
        contentWrapper(`${panel.description} panel content`, content));

      return this;
    }

    #panels = new Map();

    #onBuild = (...rest) => {
      const me = this.#onBuild.name;
      this.logger.entered(me, rest);

      for (const panel of this.#panels.values()) {
        panel.build();
      }

      const middle = document.createElement('div');
      middle.append(
        this.left.container, this.main.container, this.right.container
      );
      this.container.replaceChildren(
        this.top.container, middle, this.bottom.container
      );

      this.logger.leaving(me);
    }

    #onDestroy = (...rest) => {
      const me = this.#onDestroy.name;
      this.logger.entered(me, rest);

      for (const panel of this.#panels.values()) {
        panel.destroy();
      }
      this.#panels.clear();

      this.logger.leaving(me);
    }

  }

  /**
   * Supported panels.
   *
   * @readonly
   * @enum {Symbol}
   * @alias NexusHoratio.widget.Layout.Panel
   */
  Layout.Panel = {
    BOTTOM: Symbol.for('bottom'),
    LEFT: Symbol.for('left'),
    MAIN: Symbol.for('main'),
    RIGHT: Symbol.for('right'),
    TOP: Symbol.for('top'),
  };

  Object.freeze(Layout.Panel);

  /* eslint-disable require-jsdoc */
  /* eslint-disable no-undefined */
  class LayoutTestCase extends NH.xunit.TestCase {

    testIsDiv() {
      // Assemble
      const w = new Layout(this.id);

      // Assert
      this.assertEqual(w.container.tagName, 'DIV', 'correct element');
    }

    testPanelsStartSimple() {
      // Assemble
      const w = new Layout(this.id);

      // Assert
      this.assertTrue(w.main instanceof Widget, 'main');
      this.assertRegExp(w.main.name, / main panel content/u, 'main name');
      this.assertTrue(w.top instanceof Widget, 'top');
      this.assertRegExp(w.top.name, / top panel content/u, 'top name');
      this.assertTrue(w.bottom instanceof Widget, 'bottom');
      this.assertTrue(w.left instanceof Widget, 'left');
      this.assertTrue(w.right instanceof Widget, 'right');
    }

    testSetWorks() {
      // Assemble
      const w = new Layout(this.id);

      // Act
      w.set(Layout.Panel.MAIN, 'main')
        .set(Layout.Panel.TOP, document.createElement('div'));

      // Assert
      this.assertTrue(w.main instanceof Widget, 'main');
      this.assertEqual(
        w.main.name, 'StringAdapter main panel content', 'main name'
      );
      this.assertTrue(w.top instanceof Widget, 'top');
      this.assertEqual(
        w.top.name, 'ElementAdapter top panel content', 'top name'
      );
    }

    testSetRequiresPanel() {
      // Assemble
      const w = new Layout(this.id);

      // Act/Assert
      this.assertRaises(
        TypeError,
        () => {
          w.set('main', 'main');
        }
      );
    }

    testDefaultBuilds() {
      // Assemble
      const w = new Layout(this.id);

      // Act
      w.build();

      // Assert
      const expected = [
        '<content.*-top-panel-.*></content>',
        '<div>',
        '<content.*-left-panel-.*></content>',
        '<content.*-main-panel-.*></content>',
        '<content.*-right-panel-.*></content>',
        '</div>',
        '<content.*-bottom-panel-.*></content>',
      ].join('');
      this.assertRegExp(w.container.innerHTML, RegExp(expected, 'u'));
    }

    testWithContentBuilds() {
      // Assemble
      const w = new Layout(this.id);
      w.set(Layout.Panel.MAIN, 'main')
        .set(Layout.Panel.TOP, 'top')
        .set(Layout.Panel.BOTTOM, 'bottom')
        .set(Layout.Panel.RIGHT, 'right')
        .set(Layout.Panel.LEFT, 'left');

      // Act
      w.build();

      // Assert
      this.assertEqual(w.container.innerText, 'topleftmainrightbottom');
    }

    testResettingPanelDestroysPrevious() {
      // Assemble
      const calls = [];
      const cb = (...rest) => {
        calls.push(rest);
      };
      const w = new Layout(this.id);
      const initMain = w.main;
      initMain.on('destroy', cb);
      const newMain = contentWrapper(this.id, 'Replacement main');

      // Act
      w.set(Layout.Panel.MAIN, newMain);
      w.build();

      // Assert
      this.assertEqual(calls, [['destroy', initMain]], 'old main destroyed');
      this.assertEqual(
        w.container.innerText, 'Replacement main', 'new content'
      );
    }

    testDestroy() {
      // Assemble
      const calls = [];
      const cb = (evt) => {
        calls.push(evt);
      };
      const w = new Layout(this.id)
        .set(Layout.Panel.MAIN, 'main')
        .build();

      w.top.on('destroy', cb);
      w.left.on('destroy', cb);
      w.main.on('destroy', cb);
      w.right.on('destroy', cb);
      w.bottom.on('destroy', cb);

      this.assertEqual(w.container.innerText, 'main', 'sanity check');

      // Act
      w.destroy();

      // Assert
      this.assertEqual(w.container.innerText, '', 'post destroy inner');
      this.assertEqual(w.main, undefined, 'post destroy main');
      this.assertEqual(
        calls,
        ['destroy', 'destroy', 'destroy', 'destroy', 'destroy'],
        'each panel was destroyed'
      );
    }

    static { this.register(); }

  }
  /* eslint-enable */

  /**
   * Column for the {@link NexusHoratio.widget.Grid Grid} widget.
   *
   * @memberof NexusHoratio.widget
   */
  class GridColumn {

    /**
     * @callback ColumnClassesFunc
     * @memberof NexusHoratio.widget.GridColumn~
     * @param {NexusHoratio.widget.Grid~GridRecord} record - Record to style.
     * @param {string} field - Field to style.
     * @returns {string[]} CSS classes for item.
     */

    /**
     * @callback RenderFunc
     * @memberof NexusHoratio.widget.GridColumn~
     * @param {NexusHoratio.widget.Grid~GridRecord} record - Record to render.
     * @param {string} field - Field to render.
     * @returns {NexusHoratio.widget.Widget} Rendered content.
     */

    /** @param {string} field - Which field to render by default. */
    constructor(field) {
      if (!field) {
        const msg = 'A "field" is required';
        const opts = {
          cause: {
            code: NH.base.Code.INVALID_ARGUMENT,
            reason: 'MissingField',
          },
        };
        throw new Error(msg, opts);
      }
      this.#field = field;
      this.#uid = NH.base.uuId(this.constructor.name);
      this.colClassesFunc()
        .renderFunc()
        .setTitle();
    }

    /**
     * This default implementation uses the field.
     *
     * @method
     * @implements {NexusHoratio.widget.GridColumn~ColumnClassesFunc}
     * @param {NexusHoratio.widget.Grid~GridRecord} record - Record to style.
     * @param {string} field - Field to style.
     * @returns {string[]} CSS classes for item.
     */
    static defaultClassesFunc = (record, field) => {
      const result = [field];
      return result;
    }

    /**
     * @method
     * @implements {NexusHoratio.widget.GridColumn~RenderFunc}
     * @param {NexusHoratio.widget.Grid~GridRecord} record - Record to render.
     * @param {string} field - Field to render.
     * @returns {NexusHoratio.widget.Widget} Rendered content.
     */
    static defaultRenderFunc = (record, field) => {
      const result = contentWrapper(field, record[field]);
      return result;
    }

    /** @type {string} */
    get field() {
      return this.#field;
    }

    /** @type {string} */
    get title() {
      return this.#title;
    }

    /** @type {string} */
    get uid() {
      return this.#uid;
    }

    /**
     * Use the registered rendering function to create the widget.
     *
     * @param {NexusHoratio.widget.Grid~GridRecord} record - Record to render.
     * @returns {NexusHoratio.widget.Widget} Rendered content.
     */
    render(record) {
      return contentWrapper(
        this.#field, this.#renderFunc(record, this.#field)
      );
    }

    /**
     * Use the registered {@link
     * NexusHoratio.widget.GridColumn~ColumnClassesFunc ColumnClassesFunc} to
     * return CSS classes.
     *
     * @param {NexusHoratio.widget.Grid~GridRecord} record - Record to
     * examine.
     * @returns {string[]} CSS classes for this record.
     */
    classList(record) {
      return this.#colClassesFunc(record, this.#field);
    }

    /**
     * Sets the function used to style a cell.
     *
     * If no value is passed, it will set the default function.
     *
     * @param {NexusHoratio.widget.GridColumn~ColumnClassesFunc} func -
     * Styling function.
     * @returns {NexusHoratio.widget.GridColumn} This instance, for chaining.
     */
    colClassesFunc(func = GridColumn.defaultClassesFunc) {
      if (!(func instanceof Function)) {
        const msg = 'Is not a function';
        const opts = {
          cause: {
            code: NH.base.Code.INVALID_ARGUMENT,
            reason: 'ColClassesNotFunction',
            widget: this.name,
          },
        };
        throw new Error(msg, opts);
      }
      this.#colClassesFunc = func;
      return this;
    }

    /**
     * Sets the function used to render the column.
     *
     * If no value is passed, it will set the default function.
     *
     * @param {NexusHoratio.widget.GridColumn~RenderFunc} [func] - Rendering
     * function.
     * @returns {NexusHoratio.widget.GridColumn} This instance, for chaining.
     */
    renderFunc(func = GridColumn.defaultRenderFunc) {
      if (!(func instanceof Function)) {
        const msg = 'Is not a function';
        const opts = {
          cause: {
            code: NH.base.Code.INVALID_ARGUMENT,
            reason: 'RenderNotFunction',
            widget: this.title,
          },
        };
        throw new Error(msg, opts);
      }
      this.#renderFunc = func;
      return this;
    }

    /**
     * Set the title string.
     *
     * If no value is passed, it will default back to the name of the field.
     *
     * @param {string} [title] - New title for the column.
     * @returns {NexusHoratio.widget.GridColumn} This instance, for chaining.
     */
    setTitle(title) {
      this.#title = title ?? NH.base.simpleParseWords(this.#field)
        .join(' ');
      return this;
    }

    #colClassesFunc
    #field
    #renderFunc
    #title
    #uid

  }

  /* eslint-disable no-empty-function */
  /* eslint-disable no-new */
  /* eslint-disable require-jsdoc */
  class GridColumnTestCase extends NH.xunit.TestCase {

    testNoArgument() {
      this.assertRaisesCause(
        Error,
        {
          code: NH.base.Code.INVALID_ARGUMENT,
          reason: 'MissingField',
        },
        () => {
          new GridColumn();
        }
      );
    }

    testWithFieldName() {
      // Assemble
      const col = new GridColumn('fieldName');

      // Assert
      this.assertEqual(col.field, 'fieldName');
    }

    testBadRenderFunc() {
      this.assertRaisesCause(
        Error,
        {
          code: NH.base.Code.INVALID_ARGUMENT,
          reason: 'RenderNotFunction',
          widget: 'test Field',
        },
        () => {
          new GridColumn('testField')
            .renderFunc('string');
        }
      );
    }

    testGoodRenderFunc() {
      this.assertNoRaises(
        () => {
          new GridColumn('fiend')
            .renderFunc(() => {});
        }
      );
    }

    testExplicitTitle() {
      // Assemble
      const col = new GridColumn('fieldName')
        .setTitle('Col Title');

      // Assert
      this.assertEqual(col.title, 'Col Title');
    }

    testDefaultTitle() {
      // Assemble
      const col = new GridColumn('fieldName');

      // Assert
      this.assertEqual(col.title, 'field Name');
    }

    testUid() {
      // Assemble
      const col = new GridColumn(this.id);

      // Assert
      this.assertRegExp(col.uid, /^GridColumn-/u);
    }

    testDefaultRenderer() {
      // Assemble
      const col = new GridColumn('name');
      const record = {name: 'Bob', job: 'Artist'};

      // Act
      const w = col.render(record);

      // Assert
      this.assertTrue(w instanceof Widget, 'correct type');
      this.assertEqual(w.build().container.innerHTML, 'Bob', 'right content');
    }

    testCanSetRenderFunc() {
      // Assemble
      function renderFunc(record, field) {
        return contentWrapper(
          this.id, `${record.name}|${record.job}|${field}`
        );
      }

      const col = new GridColumn('name');
      const record = {name: 'Bob', job: 'Artist'};

      // Act I - Default
      this.assertEqual(
        col.render(record)
          .build().container.innerHTML,
        'Bob',
        'default func'
      );

      // Act II - Custom
      this.assertEqual(
        col.renderFunc(renderFunc)
          .render(record)
          .build().container.innerHTML,
        'Bob|Artist|name',
        'custom func'
      );

      // Act III - Back to default
      this.assertEqual(
        col.renderFunc()
          .render(record)
          .build().container.innerHTML,
        'Bob',
        'back to default'
      );
    }

    testRenderAlwaysReturnsWidget() {
      // Assemble
      function renderFunc(record, field) {
        return `${record.name}|${record.job}|${field}`;
      }

      const col = new GridColumn('name')
        .renderFunc(renderFunc);
      const record = {name: 'Bob', job: 'Artist'};

      // Act
      const w = col.render(record);

      // Assert
      this.assertTrue(w instanceof Widget);
    }

    testDefaultClassesFunc() {
      // Assemble
      const col = new GridColumn('name');
      const record = {name: 'Bob', job: 'Artist'};

      // Act
      const cl = col.classList(record);

      // Assert
      this.assertTrue(cl.includes('name'));
    }

    testCanSetClassesFunc() {
      // Assemble
      function colClassesFunc(record, field) {
        return [`my-${field}`, 'xyzzy'];
      }
      const col = new GridColumn('name');
      const record = {name: 'Bob', job: 'Artist'};

      // Act I - Default
      let cl = col.classList(record);

      // Assert
      this.assertTrue(cl.includes('name'), 'default func has field');
      this.assertFalse(cl.includes('xyzzy'), 'no magic');

      // Act II - Custom
      col.colClassesFunc(colClassesFunc);
      cl = col.classList(record);

      // Assert
      this.assertTrue(cl.includes('my-name'), 'custom has field');
      this.assertTrue(cl.includes('xyzzy'), 'plays adventure');

      // Act III - Back to default
      col.colClassesFunc();
      cl = col.classList(record);

      // Assert
      this.assertTrue(cl.includes('name'), 'back to default');
      this.assertFalse(cl.includes('xyzzy'), 'no more magic');
    }

    static { this.register(); }

  }
  /* eslint-enable */

  /**
   * Implements the Grid pattern.
   *
   * Grid widgets will need `aria-*` attributes, TBD.
   *
   * A Grid consist of defined columns and data.
   *
   * The data is an array of objects that the caller can manipulate as needed,
   * such as adding/removing/updating items, sorting, etc.
   *
   * The columns is an array of {@link NexusHoratio.widget.GridColumn
   * GridColumn}s that the caller can manipulate as needed.
   *
   * Row based CSS classes can be controlled by setting a {@link
   * NexusHoratio.widget.Grid~RowClassesFunc RowClassesFunc} using {@link
   * NexusHoratio.widget.Grid#rowClassesFunc rowClassesFunc}.
   *
   * @memberof NexusHoratio.widget
   * @extends NexusHoratio.widget.Widget
   */
  class Grid extends Widget {

    /**
     * Arbitrary object to be used as data for {@link NexusHoratio.widget.Grid
     * Grid}.
     *
     * @typedef {object} GridRecord
     * @memberof NexusHoratio.widget.Grid~
     */

    /**
     * @callback RowClassesFunc
     * @memberof NexusHoratio.widget.Grid~
     * @param {NexusHoratio.widget.Grid~GridRecord} record - Record to style.
     * @returns {string[]} CSS classes to add to row.
     */

    /** @param {string} instanceName - Name for this instance. */
    constructor(instanceName) {
      super(instanceName, 'table');
      this.on('build', this.#onBuild)
        .on('destroy', this.#onDestroy)
        .rowClassesFunc();
    }

    /**
     * The default implementation sets no classes.
     *
     * @method
     * @implements {NexusHoratio.widget.Grid~RowClassesFunc}
     * @returns {string[]} CSS classes to add to row.
     */
    static defaultClassesFunc = () => {
      const result = [];
      return result;
    }

    /** @type {NexusHoratio.widget.GridColumn[]} */
    get columns() {
      return this.#columns;
    }

    /** @type {object[]} */
    get data() {
      return this.#data;
    }

    /**
     * @param {object[]} array - Data used by the Grid.
     * @returns {NexusHoratio.widget.Grid} This instance, for chaining.
     */
    set(array) {
      this.#data = array;
      return this;
    }

    /**
     * Sets the function used to style a row.
     *
     * If no value is passed, it will set the default function.
     *
     * @param {NexusHoratio.widget.Grid~RowClassesFunc} func - Styling
     * function.
     * @returns {NexusHoratio.widget.Grid} This instance, for chaining.
     */
    rowClassesFunc(func = Grid.defaultClassesFunc) {
      if (!(func instanceof Function)) {
        const msg = 'Is not a function';
        const opts = {
          cause: {
            code: NH.base.Code.INVALID_ARGUMENT,
            reason: 'RowClassesNotFunction',
            widget: this.name,
          },
        };
        throw new Error(msg, opts);
      }
      this.#rowClassesFunc = func;
      return this;
    }

    #built = [];
    #columns = [];
    #data = [];
    #rowClassesFunc;
    #tbody
    #thead

    #resetBuilt = () => {
      for (const row of this.#built) {
        for (const cell of row.cells) {
          cell.widget.destroy();
        }
      }

      this.#built.length = 0;
    }

    #resetContainer = () => {
      this.container.innerHTML = '';
      this.#thead = document.createElement('thead');
      this.#tbody = document.createElement('tbody');
      this.container.append(this.#thead, this.#tbody);
    }

    #populateBuilt = () => {
      for (const row of this.#data) {
        const built = {
          classes: this.#rowClassesFunc(row),
          cells: [],
        };
        for (const col of this.#columns) {
          built.cells.push(
            {
              widget: col.render(row),
              classes: col.classList(row),
            }
          );
        }
        this.#built.push(built);
      }
    }

    #buildHeader = () => {
      const tr = document.createElement('tr');
      for (const col of this.#columns) {
        const th = document.createElement('th');
        th.append(col.title);
        tr.append(th);
      }
      this.#thead.append(tr);
    }

    #buildRows = () => {
      for (const row of this.#built) {
        const tr = document.createElement('tr');
        tr.classList.add(...row.classes);
        for (const cell of row.cells) {
          const td = document.createElement('td');
          td.append(cell.widget.build().container);
          td.classList.add(...cell.classes);
          tr.append(td);
        }
        this.#tbody.append(tr);
      }
    }

    #onBuild = (...rest) => {
      const me = this.#onBuild.name;
      this.logger.entered(me, rest);

      this.#resetBuilt();
      this.#resetContainer();
      this.#populateBuilt();
      this.#buildHeader();
      this.#buildRows();

      this.logger.leaving(me);
    }

    #onDestroy = (...rest) => {
      const me = this.#onDestroy.name;
      this.logger.entered(me, rest);

      this.#resetBuilt();

      this.logger.leaving(me);
    }

  }

  /* eslint-disable max-lines-per-function */
  /* eslint-disable require-jsdoc */
  class GridTestCase extends NH.xunit.TestCase {

    testDefaults() {
      // Assemble
      const w = new Grid(this.id);

      // Assert
      this.assertEqual(w.container.tagName, 'TABLE', 'correct element');
      this.assertEqual(w.columns, [], 'default columns');
      this.assertEqual(w.data, [], 'default data');
    }

    testColumnsAreLive() {
      // Assemble
      const w = new Grid(this.id);
      const col = new GridColumn('fieldName');

      // Act
      w.columns.push(col, 1);

      // Assert
      this.assertEqual(w.columns, [col, 1], 'note lack of sanity checking');
    }

    testSetUpdatesData() {
      // Assemble
      const w = new Grid(this.id);

      // Act
      w.set([{id: 1, name: 'Sally'}]);

      // Assert
      this.assertEqual(w.data, [{id: 1, name: 'Sally'}]);
    }

    testBadRowClasses() {
      this.assertRaisesCause(
        Error,
        {
          code: NH.base.Code.INVALID_ARGUMENT,
          reason: 'RowClassesNotFunction',
          widget: `Grid ${this.id}`,
        },
        () => {
          new Grid(this.id)
            .rowClassesFunc('string');
        }
      );
    }

    testDataIsLive() {
      // Assemble
      const w = new Grid(this.id);
      const data = [{id: 1, name: 'Sally'}];
      w.set(data);

      // Act I - More
      data.push({id: 2, name: 'Jane'}, {id: 3, name: 'Puff'});

      // Assert
      this.assertEqual(
        w.data,
        [
          {id: 1, name: 'Sally'},
          {id: 2, name: 'Jane'},
          {id: 3, name: 'Puff'},
        ],
        'new data was added'
      );

      // Act II - Sort
      data.sort((a, b) => a.name.localeCompare(b.name));

      // Assert
      this.assertEqual(
        w.data,
        [
          {name: 'Jane', id: 2},
          {name: 'Puff', id: 3},
          {name: 'Sally', id: 1},
        ],
        'data was sorted'
      );
    }

    testEmptyBuild() {
      // Assemble
      const w = new Grid(this.id);

      // Act
      w.build();

      // Assert
      const expected = [
        `<table id="Grid-[^-]*-${GUID}[^"]*">`,
        '<thead><tr></tr></thead>',
        '<tbody></tbody>',
        '</table>',
      ].join('');
      this.assertRegExp(w.container.outerHTML, RegExp(expected, 'u'));
    }

    testBuildWithData() {
      // Assemble
      function renderInt(record, field) {
        const span = document.createElement('span');
        span.append(record[field]);
        return span;
      }
      function renderType(record) {
        return `${record.stage}, ${record.species}`;
      }

      const w = new Grid(this.id);
      const data = [
        {id: 1, name: 'Sally', species: 'human', stage: 'juvenile'},
        {name: 'Jane', id: 2, species: 'human', stage: 'juvenile'},
        {name: 'Puff', id: 3, species: 'feline', stage: 'juvenile'},
      ];
      w.set(data);
      w.columns.push(
        new GridColumn('id')
          .renderFunc(renderInt),
        new GridColumn('name'),
        new GridColumn('typ')
          .setTitle('Type')
          .renderFunc(renderType),
      );

      // Act I - First build
      w.build();

      // Assert
      const expected = [
        '<table id="Grid-[^"]*">',
        '<thead>',
        '<tr><th>id</th><th>name</th><th>Type</th></tr>',
        '</thead>',
        '<tbody>',
        '<tr class="">',

        `<td class="id"><content id="ElementAdapter-id-${GUID}-container">`,
        '<span>1</span>',
        '</content></td>',

        '<td class="name"><content id="StringAdapter-name-.*-container">',
        'Sally',
        '</content></td>',

        `<td class="typ"><content id="StringAdapter-typ-${GUID}-container">`,
        'juvenile, human',
        '</content></td>',

        '</tr>',
        '<tr class="">',

        `<td class="id"><content id="ElementAdapter-id-${GUID}-container">`,
        '<span>2</span>',
        '</content></td>',

        '<td class="name"><content id="StringAdapter-name-.*-container">',
        'Jane',
        '</content></td>',

        `<td class="typ"><content id="StringAdapter-typ-${GUID}-container">`,
        'juvenile, human',
        '</content></td>',

        '</tr>',
        '<tr class="">',

        `<td class="id"><content id="ElementAdapter-id-${GUID}-container">`,
        '<span>3</span>',
        '</content></td>',

        '<td class="name"><content id="StringAdapter-name-.*-container">',
        'Puff',
        '</content></td>',

        `<td class="typ"><content id="StringAdapter-typ-${GUID}-container">`,
        'juvenile, feline',
        '</content></td>',

        '</tr>',
        '</tbody>',
        '</table>',
      ].join('');
      this.assertRegExp(
        w.container.outerHTML,
        RegExp(expected, 'u'),
        'first build'
      );

      // Act II - Rebuild is sensible
      w.build();
      this.assertRegExp(
        w.container.outerHTML,
        RegExp(expected, 'u'),
        'second build'
      );
    }

    testBuildWithClasses() {
      // Assemble
      function renderInt(record, field) {
        const span = document.createElement('span');
        span.append(record[field]);
        return span;
      }
      function renderType(record) {
        return `${record.stage}, ${record.species}`;
      }
      function rowClassesFunc(record) {
        return [record.species, record.stage];
      }

      const data = [
        {id: 1, name: 'Sally', species: 'human', stage: 'juvenile'},
        {name: 'Puff', id: 3, species: 'feline', stage: 'juvenile'},
        {name: 'Bob', id: 4, species: 'alien', stage: 'adolescent'},
      ];
      const w = new Grid(this.id)
        .set(data)
        .rowClassesFunc(rowClassesFunc);
      w.columns.push(
        new GridColumn('id')
          .renderFunc(renderInt),
        new GridColumn('name'),
        new GridColumn('tpe')
          .setTitle('Type')
          .renderFunc(renderType),
      );

      // Act
      w.build();

      // Assert
      const expected = [
        '<table id="Grid-[^"]*">',
        '<thead>',
        '<tr><th>id</th><th>name</th><th>Type</th></tr>',
        '</thead>',
        '<tbody>',
        '<tr class="human juvenile">',

        `<td class="id"><content id="ElementAdapter-id-${GUID}-container">`,
        '<span>1</span>',
        '</content></td>',

        '<td class="name"><content id="StringAdapter-name-.*-container">',
        'Sally',
        '</content></td>',

        `<td class="tpe"><content id="StringAdapter-tpe-${GUID}-container">`,
        'juvenile, human',
        '</content></td>',

        '</tr>',
        '<tr class="feline juvenile">',

        `<td class="id"><content id="ElementAdapter-id-${GUID}-container">`,
        '<span>3</span>',
        '</content></td>',

        '<td class="name"><content id="StringAdapter-name-.*-container">',
        'Puff',
        '</content></td>',

        `<td class="tpe"><content id="StringAdapter-tpe-${GUID}-container">`,
        'juvenile, feline',
        '</content></td>',

        '</tr>',
        '<tr class="alien adolescent">',

        `<td class="id"><content id="ElementAdapter-id-${GUID}-container">`,
        '<span>4</span>',
        '</content></td>',

        '<td class="name"><content id="StringAdapter-name-.*-container">',
        'Bob',
        '</content></td>',

        `<td class="tpe"><content id="StringAdapter-tpe-${GUID}-container">`,
        'adolescent, alien',
        '</content></td>',

        '</tr>',
        '</tbody>',
        '</table>',
      ].join('');
      this.assertRegExp(
        w.container.outerHTML,
        RegExp(expected, 'u'),
      );
    }

    testRebuildDestroys() {
      // Assemble
      const calls = [];
      const cb = (...rest) => {
        calls.push(rest);
      };
      const item = contentWrapper(this.id, 'My data.')
        .on('destroy', cb);
      const w = new Grid(this.id);
      w.data.push({item: item});
      w.columns.push(new GridColumn('item'));

      // Act
      w.build()
        .build();

      // Assert
      this.assertEqual(calls, [['destroy', item]]);
    }

    testDestroy() {
      // Assemble
      const calls = [];
      const cb = (...rest) => {
        calls.push(rest);
      };
      const item = contentWrapper(this.id, 'My data.')
        .on('destroy', cb);
      const w = new Grid(this.id);
      w.data.push({item: item});
      w.columns.push(new GridColumn('item'));

      // Act
      w.build()
        .destroy();

      // Assert
      this.assertEqual(calls, [['destroy', item]]);
    }

    static { this.register(); }

  }
  /* eslint-enable */

  /**
   * Tab item for the {@link NexusHoratio.widget.Tabs} widget.
   *
   * A {@link NexusHoratio.widget.TabItem TabItem} manages two {@link
   * NexusHoratio.widget.Widget Widget}s: {@link
   * NexusHoratio.widget.TabItem#panel panel} and {@link
   * NexusHoratio.widget.TabItem#tab tab}.
   *
   * @ignore
   * @memberof NexusHoratio.widget
   */
  class TabItem {

    /** @hideconstructor */
    constructor() {
      this.setTab()
        .setPanel();
    }

    /** @type {NexusHoratio.widget.Widget} */
    get panel() {
      return this.#panel;
    }

    /** @type {NexusHoratio.widget.Widget} */
    get tab() {
      return this.#tab;
    }

    /**
     * Set the tab.
     *
     * @param {NexusHoratio.widget~Content} [tab=''] - Content to use for the
     * tab.
     * @returns {NexusHoratio.widget.TabItem} This instance for chaining.
     */
    setTab(tab = '') {
      this.#tab?.destroy();
      this.#tab = contentWrapper('tab content', tab)
        .attrText('role', 'tab');

      return this;
    }

    /**
     * Set the panel.
     *
     * @param {NexusHoratio.widget~Content} [panel=''] - Content to use for
     * the panel.
     * @returns {NexusHoratio.widget.TabItem} This instance for chaining.
     */
    setPanel(panel = '') {
      this.#panel?.destroy();
      this.#panel = contentWrapper('panel content', panel)
        .attrText('role', 'tabpanel');

      return this;
    }

    #panel
    #tab

  }

  /* eslint-disable require-jsdoc */
  class TabItemTestCase extends NH.xunit.TestCase {

    testTab() {
      // Assemble/Act I - Default
      const tabItem = new TabItem();

      // Assert
      this.assertTrue(tabItem.tab instanceof Widget, 'default widget');
      this.assertEqual(
        tabItem.tab.name, 'StringAdapter tab content', 'default name'
      );
      this.assertEqual(tabItem.tab.container.role, 'tab', 'default role');

      // Act II - Custom
      const content = contentWrapper('custom content', 'new tab content');
      content.attrText('role', 'bogus');
      this.assertEqual(content.container.role, 'bogus', 'new sanity check');
      tabItem.setTab(content);

      // Assert
      this.assertEqual(
        tabItem.tab.name, 'StringAdapter custom content', 'custom content'
      );
      this.assertEqual(tabItem.tab.container.role, 'tab', 'custom role');
      this.assertEqual(content.container.role, 'tab', 'set sanity check');

      // Act III - Back to default
      tabItem.setTab();

      // Assert
      this.assertEqual(
        tabItem.tab.name, 'StringAdapter tab content', 'default again'
      );
    }

    testPanel() {
      // Assemble/Act I - Default
      const tabItem = new TabItem();

      // Assert
      this.assertTrue(tabItem.panel instanceof Widget, 'default widget');
      this.assertEqual(
        tabItem.panel.name, 'StringAdapter panel content', 'default name'
      );
      this.assertEqual(
        tabItem.panel.container.role, 'tabpanel', 'default role'
      );

      // Act II - Custom
      const content = contentWrapper('custom content', 'new panel content');
      content.attrText('role', 'bogus');
      this.assertEqual(content.container.role, 'bogus', 'new sanity check');
      tabItem.setPanel(content);

      // Assert
      this.assertEqual(
        tabItem.panel.name, 'StringAdapter custom content', 'custom content'
      );
      this.assertEqual(
        tabItem.panel.container.role, 'tabpanel', 'default role'
      );
      this.assertEqual(
        content.container.role, 'tabpanel', 'set sanity check'
      );

      // Act III - Back to default
      tabItem.setPanel();

      // Assert
      this.assertEqual(
        tabItem.panel.name, 'StringAdapter panel content', 'default again'
      );
    }

    static { this.register(); }

  }
  /* eslint-enable */

  /**
   * Implements the Tabs pattern.
   *
   * Tabs widgets will need `aria-*` attributes, TBD.
   *
   * @ignore
   * @memberof NexusHoratio.widget
   * @extends NexusHoratio.widget.Widget
   */
  class Tabs extends Widget {

    /** @param {string} instanceName - Name for this instance. */
    constructor(instanceName) {
      super(instanceName, 'tabs');
      this.attrText('role', 'tabs');
      // The selectors are conservatively redundant.
      this.installStyle('nh-tabs', [
        'tabs[role="tabs"] {display: inline-block;}',
        'tablist[role="tablist"] {display: flex;}',
        'tablist [role="tab"] {cursor: pointer;}',
      ]);
      this.on('build', this.#onBuild)
        .on('destroy', this.#onDestroy)
        .on('verify', this.#onVerify);
      this.#tablistObserver = new MutationObserver(this.#tablistHandler);
    }

    /** @type {NexusHoratio.widget.Tabs.Activation} */
    get activationMode() {
      return this.#activationMode;
    }

    /**
     * Index of current focused tab.
     *
     * @type {number}
     */
    get currentFocusedIndex() {
      return this.#tabItems.findIndex(
        x => x.tab.container.matches(':focus')
      );
    }

    /**
     * Index of current active tab based upon activation mode.
     *
     * @type {number}
     */
    get currentIndex() {
      return this.#activationMode === Tabs.Activation.AUTOMATIC
        ? this.currentSelectedIndex
        : this.currentFocusedIndex;
    }

    /**
     * Index of current selected tab.
     *
     * @type {number}
     */
    get currentSelectedIndex() {
      return this.#tabItems.findIndex(
        x => x.tab.container.getAttribute('aria-selected') === 'true'
      );
    }

    /** @type {NexusHoratio.widget.TabItem[]} */
    get tabItems() {
      return this.#tabItems;
    }

    /**
     * Activate a specific tab if not already active.
     *
     * @param {NexusHoratio.widget.TabItem} item - Tab item to activate.
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    activateTab(item) {
      const current = this.#tabItems.at(this.currentSelectedIndex);
      if (current !== item) {
        current.tab.attrText('aria-selected', 'false');
        item.tab.attrText('aria-selected', 'true');
      }
      return this;
    }

    /**
     * Move focus to a specific tab, activating it if appropriate.
     *
     * @param {NexusHoratio.widget.TabItem} item - Tab item to activate.
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    gotoTab(item) {
      if (this.tabItems.includes(item)) {
        item.tab.container.focus();
        if (this.#activationMode === Tabs.Activation.AUTOMATIC) {
          this.activateTab(item);
        }
      }
      return this;
    }

    /**
     * Activate the first tab.
     *
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    first() {
      this.gotoTab(this.#tabItems.at(0));
      return this;
    }

    /**
     * Activate the last tab.
     *
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    last() {
      this.gotoTab(this.#tabItems.at(NH.base.LAST_ITEM));
      return this;
    }

    /**
     * Activate the next tab.
     *
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    next() {
      this.#switchTab(NH.base.ONE_ITEM);
      return this;
    }

    /**
     * Activate the previous tab.
     *
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    prev() {
      this.#switchTab(-NH.base.ONE_ITEM);
      return this;
    }

    /**
     * Set whether tab activation should be manual or automatic.
     *
     * @param {NexusHoratio.widget.Tabs.Activation} mode - Mode to use.
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    setActivationMode(mode) {
      this.#activationMode = mode;
      return this;
    }

    #activationMode
    #tabItems = [];
    #tablist
    #tablistObserver

    #resetContainer = () => {
      this.container.innerHTML = '';
      this.#tablist = document.createElement('tablist');
      this.#tablist.role = 'tablist';
      this.#tablist.ariaOrientation = 'horizontal';
      this.#tablistObserver.observe(
        this.#tablist, {attributes: true, subtree: true}
      );
      this.container.append(this.#tablist);
    }

    #ensureSingleSelected = () => {
      let selectedTrue = null;
      for (const tabItem of this.#tabItems) {
        const tab = tabItem.tab;
        const selected = tab.container.getAttribute('aria-selected');
        const tabIndex = tab.container.getAttribute('tabindex');

        if (selected === 'true' && !selectedTrue) {
          selectedTrue = tab;
          if (tabIndex !== '0') {
            tab.attrText('tabindex', '0');
          }
        } else {
          // Do not explicitly set, as that will trigger the mutation
          // observer.
          if (selected !== 'false') {
            tab.attrText('aria-selected', 'false');
          }
          if (tabIndex !== '-1') {
            tab.attrText('tabindex', '-1');
          }
        }
      }

      if (!selectedTrue) {
        this.#tabItems.at(0)?.tab.attrText('aria-selected', 'true');
      }
    }

    #populateTabItems = () => {
      const me = this.#populateTabItems.name;
      this.logger.entered(me);

      for (const tabItem of this.#tabItems) {
        const tab = tabItem.tab.build();
        const panel = tabItem.panel.build();

        tab.attrElements('aria-controls', panel);
        panel.attrElements('aria-labelledby', tab);

        tab.container.addEventListener('click', this.#onTabClick);
        tab.container.addEventListener('keydown', this.#onTabKeydown);

        this.#tablist.append(tab.container);
        this.container.append(panel.container);
      }

      this.#ensureSingleSelected();

      this.logger.leaving(me);
    }

    /** @param {Event} evt - Click event. */
    #onTabClick = (evt) => {
      const item = this.tabItems.find(
        x => x.tab.container === evt.target
      );

      this.gotoTab(item);
    }

    /** @param {Event} evt - Click event. */
    #onTabKeydown = (evt) => {
      // TODO: Add support for evt.getModifierState() to web.js.
      const mod = evt.altKey || evt.ctrlKey || evt.metaKey || evt.shiftKey;
      let handled = false;
      if (!mod) {
        switch (this.#activationMode) {
          case Tabs.Activation.AUTOMATIC:
            handled = this.#handleAutomaticActivation(evt.key);
            break;
          case Tabs.Activation.MANUAL:
            handled = this.#handleManualActivation(evt.key);
            break;
          default: {
            const msg = 'Programming error';
            const opts = {
              cause: {
                code: NH.base.Code.INTERNAL,
                reason: 'InvalidActivationMode',
                widget: this.name,
                mode: this.#activationMode,
              },
            };
            throw new Error(msg, opts);
          }
        }
      }

      if (handled) {
        evt.stopPropagation();
        evt.preventDefault();
      }
    }

    /**
     * @param {string} key - Representation of a pressed key.
     * @returns {boolean} Whether the key was handled.
     */
    #handleAutomaticActivation = (key) => {
      let handled = false;
      switch (key) {
        case 'ArrowLeft':
          this.prev();
          handled = true;
          break;
        case 'ArrowRight':
          this.next();
          handled = true;
          break;
        case 'Home':
          this.first();
          handled = true;
          break;
        case 'End':
          this.last();
          handled = true;
          break;
        default:
          break;
      }
      return handled;
    }

    /**
     * @param {string} key - Representation of a pressed key.
     */
    #handleManualActivation = (key) => {
      const msg = `Work in progress: ${key}`;
      const opts = {
        cause: {
          code: NH.base.Code.UNIMPLEMENTED,
          reason: 'WIP',
          widget: this.name,
          mode: this.#activationMode,
        },
      };
      throw new Error(msg, opts);
    }

    #tablistHandler = () => {
      this.#ensureSingleSelected();

      for (const tabItem of this.#tabItems) {
        const tab = tabItem.tab;
        const panel = tabItem.panel;
        const selected = tab.container.getAttribute('aria-selected');
        if (selected === 'true' && !panel.visible) {
          panel.show();
        } else if (selected === 'false' && panel.visible) {
          panel.hide();
        }
      }
    }

    #onBuild = (...rest) => {
      const me = this.#onBuild.name;
      this.logger.entered(me, rest);

      this.#resetContainer();
      this.#populateTabItems();

      this.logger.leaving(me);
    }

    #onDestroy = (...rest) => {
      const me = this.#onDestroy.name;
      this.logger.entered(me, rest);

      while (this.#tabItems.length) {
        const tabItem = this.#tabItems.shift();
        tabItem.tab.destroy();
        tabItem.panel.destroy();
      }

      this.logger.leaving(me);
    }

    #onVerify = (...rest) => {
      const me = this.#onVerify.name;
      this.logger.entered(me, rest);

      this.#verifyActivationMode();
      this.verifyLabelledbyOrLabel();

      this.logger.leaving(me);
    }

    /**
     * Switch to an adjacent tab.
     *
     * @param {number} direction - Either 1 or -1.
     */
    #switchTab = (direction) => {
      const len = this.tabItems.length;
      let idx = this.currentIndex;
      if (idx === NH.base.NOT_FOUND) {
        idx = 0;
      } else {
        idx = (idx + direction + len) % len;
      }
      this.gotoTab(this.tabItems.at(idx));
    }

    #verifyActivationMode = () => {
      const modes = Object.values(Tabs.Activation);
      if (!modes.includes(this.#activationMode)) {
        const msg = `${this.name} needs an activation mode explicitly set.`;
        const opts = {
          cause: {
            code: NH.base.Code.FAILED_PRECONDITION,
            reason: 'InvalidActivationMode',
            widget: this.name,
            mode: this.#activationMode,
          },
        };
        throw new Error(msg, opts);
      }
    }

  }

  /**
   * Control has tabs are activated during keyboard navigation.
   *
   * @readonly
   * @enum {Symbol}
   * @alias NexusHoratio.widget.Tabs.Activation
   */
  Tabs.Activation = {

    /** Tab is activated as soon as it is selected. */
    AUTOMATIC: Symbol.for('automatic'),

    /** Tab is activated after an activation key is used (`ENTER`/` `) */
    MANUAL: Symbol.for('manual'),
  };

  Object.freeze(Tabs.Activation);

  /* eslint-disable max-lines-per-function */
  /* eslint-disable no-magic-numbers */
  /* eslint-disable no-undefined */
  /* eslint-disable require-jsdoc */
  class TabsTestCase extends NH.xunit.TestCase {

    testDefaults() {
      // Assemble
      const w = new Tabs(this.id);

      // Assert
      this.assertEqual(w.container.tagName, 'TABS', 'correct element');
    }

    testEmptyBuild() {
      // Assemble
      const w = new Tabs(this.id)
        .setActivationMode(Tabs.Activation.AUTOMATIC)
        .attrText('aria-label', 'test widget');

      // Act
      w.build();

      // Assert
      const expected = [
        '^<tabs [^>]*>',
        '<tablist role="tablist" aria-orientation=.*>',
        '</tablist>',
        '</tabs>$',
      ].join('');
      this.assertRegExp(w.container.outerHTML, RegExp(expected, 'u'));
    }

    testTabItemsBuild() {
      // Assemble
      const w = new Tabs(this.id)
        .setActivationMode(Tabs.Activation.AUTOMATIC)
        .attrText('aria-label', 'test widget');
      const ti = new TabItem();
      w.tabItems.push(ti);

      // Act
      w.build();

      // Assert
      const expected = [
        '^<tabs [^>]*>',
        '<tablist role="tablist" aria-orientation=.*>',
        '<content [^>]*></content>',
        '</tablist>',
        '<content [^>]*></content>',
        '</tabs>$',
      ].join('');
      this.assertRegExp(w.container.outerHTML, RegExp(expected, 'u'));
    }

    testActivationMode() {
      // Assemble/Act I/Assert
      this.assertRaisesCause(
        Error,
        {
          code: NH.base.Code.FAILED_PRECONDITION,
          reason: 'InvalidActivationMode',
          widget: `Tabs ${this.id}`,
          mode: undefined,
        },
        () => {
          new Tabs(this.id)
            .attrText('aria-label', 'test widget')
            .build();
        },
        'no activation mode'
      );

      // Assemble/Act II/Assert
      this.assertRaisesCause(
        Error,
        {
          code: NH.base.Code.FAILED_PRECONDITION,
          reason: 'InvalidActivationMode',
          widget: `Tabs ${this.id}`,
          mode: 'manual',
        },
        () => {
          new Tabs(this.id)
            .setActivationMode('manual')
            .attrText('aria-label', 'test widget')
            .build();
        },
        'strings are not activation modes'
      );

      // Assemble/Act III/Assert
      this.assertNoRaises(() => {
        new Tabs(this.id)
          .setActivationMode(Tabs.Activation.AUTOMATIC)
          .attrText('aria-label', 'test widget')
          .build();
        new Tabs(this.id)
          .setActivationMode(Tabs.Activation.MANUAL)
          .attrText('aria-label', 'test widget')
          .build();
      }, 'valid modes');
    }

    testDestroy() {
      const calls = new Set();
      const cb = (...rest) => {
        calls.add(rest);
      };
      const one = new TabItem()
        .setTab('tab one')
        .setPanel('panel one');
      const oneTab = one.tab.on('destroy', cb)
        .on('destroyed', cb);
      const onePanel = one.panel.on('destroy', cb)
        .on('destroyed', cb);
      const two = new TabItem()
        .setTab('tab two')
        .setPanel('panel two');
      const twoTab = two.tab.on('destroy', cb)
        .on('destroyed', cb);
      const twoPanel = two.panel.on('destroy', cb)
        .on('destroyed', cb);
      const w = new Tabs(this.id)
        .setActivationMode(Tabs.Activation.AUTOMATIC)
        .attrText('aria-label', 'test widget');
      w.tabItems.push(one, two);

      w.build();

      this.assertEqual(calls.size, 0, 'initial');

      w.destroy();

      const expected = new Set([
        ['destroy', oneTab],
        ['destroy', onePanel],
        ['destroyed', oneTab],
        ['destroyed', onePanel],
        ['destroy', twoTab],
        ['destroy', twoPanel],
        ['destroyed', twoTab],
        ['destroyed', twoPanel],
      ]);
      this.assertEqual(calls, expected, 'destroyed calls');
      this.assertEqual(w.tabItems, [], 'destroyed tabItems');
    }

    testCurrentIndex() {
      // Assemble
      const w = new Tabs(this.id)
        .setActivationMode(Tabs.Activation.AUTOMATIC)
        .attrText('aria-label', 'test widget');

      // Act
      w.build();

      // Assert
      this.assertEqual(NH.base.NOT_FOUND, w.currentIndex, 'empty');

      // Act II
      const one = new TabItem();
      w.tabItems.push(one);
      w.build();

      // Assert
      this.assertEqual(0, w.currentIndex, 'single');

      // Act III
      const two = new TabItem();
      w.tabItems.push(two);
      w.build();
      w.gotoTab(two);

      // Assert
      this.assertEqual(1, w.currentIndex, 'two');
    }

    testGotoTab() {
      // Assemble
      const w = new Tabs(this.id)
        .setActivationMode(Tabs.Activation.AUTOMATIC)
        .attrText('aria-label', 'test widget');
      const one = new TabItem();
      const two = new TabItem();
      w.tabItems.push(one, two);
      w.build();

      // Act
      const x = w.gotoTab(null);

      // Assert
      this.assertEqual(w, x, 'chaining');
      this.assertEqual(
        ['true', 'false'],
        [
          one.tab.container.getAttribute('aria-selected'),
          two.tab.container.getAttribute('aria-selected'),
        ],
        'goto null'
      );

      // Act II
      w.gotoTab(two);

      // Assert
      this.assertEqual(
        ['false', 'true'],
        [
          one.tab.container.getAttribute('aria-selected'),
          two.tab.container.getAttribute('aria-selected'),
        ],
        'goto two'
      );

      // Act III
      const bogus = new TabItem();
      w.gotoTab(bogus);

      // Assert - Nothing should have changed
      this.assertEqual(
        ['false', 'true'],
        [
          one.tab.container.getAttribute('aria-selected'),
          two.tab.container.getAttribute('aria-selected'),
        ],
        'goto bogus'
      );
    }

    testTabItemsOnlyOneSelected() {
      // Assemble
      const w = new Tabs(this.id)
        .setActivationMode(Tabs.Activation.AUTOMATIC)
        .attrText('aria-label', 'test widget');
      const one = new TabItem();
      const two = new TabItem();
      w.tabItems.push(one, two);

      // Act
      w.build();

      // Assert
      this.assertEqual(
        ['true', 'false'],
        [
          one.tab.container.getAttribute('aria-selected'),
          two.tab.container.getAttribute('aria-selected'),
        ],
        'initial'
      );

      // Act II
      one.tab.attrText('aria-selected', 'bogus');
      w.build();

      // Assert
      this.assertEqual(
        ['true', 'false'],
        [
          one.tab.container.getAttribute('aria-selected'),
          two.tab.container.getAttribute('aria-selected'),
        ],
        'bogus'
      );

      // Act III
      two.tab.attrText('aria-selected', 'true');
      w.build();

      // Assert
      this.assertEqual(
        ['true', 'false'],
        [
          one.tab.container.getAttribute('aria-selected'),
          two.tab.container.getAttribute('aria-selected'),
        ],
        'doubled trues'
      );

      // Act IV
      one.tab.attrText('aria-selected', 'false');
      two.tab.attrText('aria-selected', 'true');
      w.build();

      // Assert
      this.assertEqual(
        ['false', 'true'],
        [
          one.tab.container.getAttribute('aria-selected'),
          two.tab.container.getAttribute('aria-selected'),
        ],
        'two'
      );
    }

    testNavigation() {
      // Assemble
      const w = new Tabs(this.id)
        .setActivationMode(Tabs.Activation.AUTOMATIC)
        .attrText('aria-label', 'test widget');
      const one = new TabItem('one');
      const two = new TabItem('two');
      const three = new TabItem('three');
      const four = new TabItem('four');
      w.tabItems.push(one, two, three, four);

      // Act
      w.build();

      // Assert
      this.assertEqual(0, w.currentIndex, 'initial');

      // Act II
      w.next();
      this.assertEqual(1, w.currentIndex, 'initial then next');

      // Act III
      w.last();
      this.assertEqual(3, w.currentIndex, 'last');

      // Act IV
      w.next();
      this.assertEqual(0, w.currentIndex, 'last then next');

      // Act V
      w.next()
        .next()
        .prev()
        .last()
        .first();
      this.assertEqual(0, w.currentIndex, 'chained first');

      // Act V
      w.prev();
      this.assertEqual(3, w.currentIndex, 'first then prev');
    }

    static { this.register(); }

  }
  /* eslint-enable */

  /**
   * Implements the Modal pattern.
   *
   * Modal widgets should have exactly one of the `aria-labelledby` or
   * `aria-label` attributes.
   *
   * Modal widgets can use `aria-describedby` to reference an element that
   * describes the purpose if not clear from the initial content.
   *
   * @memberof NexusHoratio.widget
   * @extends NexusHoratio.widget.Widget
   */
  class Modal extends Widget {

    /** @param {string} instanceName - Name for this instance. */
    constructor(instanceName) {
      super(instanceName, 'dialog');
      this.on('build', this.#onBuild)
        .on('destroy', this.#onDestroy)
        .on('verify', this.#onVerify)
        .on('show', this.#onShow)
        .on('hide', this.#onHide)
        .set('')
        .hide();
    }

    /** @type {NexusHoratio.widget.Widget} */
    get content() {
      return this.#content;
    }

    /**
     * Sets the content of this instance.
     * @param {NexusHoratio.widget~Content} content - Content to use.
     * @returns {NexusHoratio.widget.Widget} This instance, for chaining.
     */
    set(content) {
      this.#content?.destroy();
      this.#content = contentWrapper('modal content', content);
      return this;
    }

    #content

    #onBuild = (...rest) => {
      const me = this.#onBuild.name;
      this.logger.entered(me, rest);

      this.#content.build();
      this.container.replaceChildren(this.#content.container);

      this.logger.leaving(me);
    }

    #onDestroy = (...rest) => {
      const me = this.#onDestroy.name;
      this.logger.entered(me, rest);

      this.#content.destroy();
      this.#content = null;

      this.logger.leaving(me);
    }

    #onVerify = (...rest) => {
      const me = this.#onVerify.name;
      this.logger.entered(me, rest);

      this.verifyLabelledbyOrLabel();

      this.logger.leaving(me);
    }

    #onShow = (...rest) => {
      const me = this.#onShow.name;
      this.logger.entered(me, rest);

      this.container.showModal();
      this.#content.show();

      this.logger.leaving(me);
    }

    #onHide = (...rest) => {
      const me = this.#onHide.name;
      this.logger.entered(me, rest);

      this.#content.hide();
      this.container.close();

      this.logger.leaving(me);
    }

  }

  /* eslint-disable require-jsdoc */
  class ModalTestCase extends NH.xunit.TestCase {

    testDefaults() {
      // Assemble
      const w = new Modal(this.id);

      // Assert
      this.assertEqual(w.container.tagName, 'DIALOG', 'correct element');
      this.assertFalse(w.visible, 'visibility');
      this.assertTrue(w.content instanceof Widget, 'is widget');
      this.assertRegExp(w.content.name, / modal content/u, 'content name');
    }

    testSetDestroysPrevious() {
      // Assemble
      const calls = [];
      const cb = (...rest) => {
        calls.push(rest);
      };
      const w = new Modal(this.id);
      const content = w.content.on('destroy', cb);

      // Act
      w.set('new stuff');

      // Assert
      this.assertEqual(calls, [['destroy', content]]);
    }

    testCallsNestedWidget() {
      // Assemble
      const calls = [];
      const cb = (...rest) => {
        calls.push(rest);
      };
      const w = new Modal(this.id)
        .attrText('aria-label', 'test widget');
      const nest = contentWrapper(this.id, 'test content');

      nest.on('build', cb)
        .on('destroy', cb)
        .on('show', cb)
        .on('hide', cb);

      // Act
      w.set(nest)
        .build()
        .hide()
        .destroy();

      // Assert
      this.assertEqual(calls, [
        ['build', nest],
        ['hide', nest],
        ['destroy', nest],
      ]);
    }

    testVerify() {
      // Assemble
      const w = new Modal(this.id);

      // Assert
      this.assertRaisesCause(
        Error,
        {
          code: NH.base.Code.INVALID_ARGUMENT,
          reason: 'MissingLabelledbyOrLabel',
          widget: `Modal ${this.id}`,
        },
        () => {
          w.build();
        },
        'no aria attributes'
      );
    }

    static { this.register(); }

  }
  /* eslint-enable */

  /**
   * A widget that can be opened and closed on demand, designed for fairly
   * persistent information.
   *
   * The element will get `open` and `close` events.
   *
   * @memberof NexusHoratio.widget
   * @extends NexusHoratio.widget.Widget
   */
  class Info extends Widget {

    /** @param {string} instanceName - Name for this instance. */
    constructor(instanceName) {
      super(instanceName, 'dialog');
      this.logger.log(`${this.name} constructed`);
    }

    /** Open the widget. */
    open() {
      this.container.showModal();
      this.container.dispatchEvent(new Event('open'));
    }

    /** Close the widget. */
    close() {
      // HTMLDialogElement sends a close event natively.
      this.container.close();
    }

  }

  return {
    version: version,
    Widget: Widget,
    Layout: Layout,
    GridColumn: GridColumn,
    Grid: Grid,
    Modal: Modal,
    Info: Info,
  };

}());
