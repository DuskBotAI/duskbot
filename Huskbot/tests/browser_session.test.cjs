const { test } = require('node:test');
const assert = require('node:assert/strict');
const { inspectForm } = require('../src/browser_session.cjs');

test('verification pauses before filling, and the same form can resume after manual completion', () => {
    global.location = { origin: 'https://jobs.example' };
    global.getComputedStyle = () => ({ visibility: 'visible' });
    class Input {
        type = 'email';
        labels = [];
        events = [];
        get value() { return this.text || ''; }
        set value(value) { this.text = value; }
        getClientRects() { return [{}]; }
        dispatchEvent(event) { this.events.push(event.type); }
    }
    global.HTMLInputElement = Input;
    const field = new Input();
    global.document = {
        body: { innerText: 'Verify you are human' },
        querySelectorAll: selector => selector === 'input' ? [field] : [],
    };
    const profile = { email: 'person@example.test' };
    assert.match(inspectForm(profile, location.origin), /verification step/);
    assert.equal(field.value, '');
    document.body.innerText = 'Application details';
    assert.equal(field.value, '');
    assert.match(inspectForm(profile, 'https://another.example'), /different website/);
    assert.equal(field.value, '');
    assert.match(inspectForm(profile, location.origin), /Filled 1/);
    assert.equal(field.value, profile.email);
    assert.deepEqual(field.events, ['input', 'change']);
    field.value = 'manually-edited@example.test';
    inspectForm(profile, location.origin);
    assert.equal(field.value, 'manually-edited@example.test');
});

test('application entry can open Easy Apply and excludes final submission', () => {
    const { applicationEntry } = require('../src/browser_session.cjs');
    let clicked = 0;
    const button = { innerText: 'Easy Apply', getAttribute: () => null, getClientRects: () => [{}], click: () => clicked++ };
    global.getComputedStyle = () => ({visibility:'visible'});
    global.location = {hostname:'www.linkedin.com',pathname:'/jobs/view/123'};
    global.document = {querySelector: () => null, querySelectorAll: () => [button]};
    assert.equal(applicationEntry(false), true);
    assert.equal(clicked, 0);
    assert.equal(applicationEntry(true), true);
    assert.equal(clicked, 1);
    button.innerText = 'Submit application';
    assert.equal(applicationEntry(true), false);
    assert.equal(clicked, 1);
});
