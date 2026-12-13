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

test('saved login is typed only on its own website and submitted once', () => {
    const { signIn } = require('../src/browser_session.cjs');
    global.getComputedStyle = () => ({visibility:'visible'});
    class Input {
        constructor(type) { this.type = type; }
        get value() { return this.text || ''; }
        set value(value) { this.text = value; }
        getClientRects() { return [{}]; }
        dispatchEvent() {}
    }
    global.HTMLInputElement = Input;
    const user = new Input('text'), password = new Input('password');
    let submitted = 0, opened = 0;
    const submit = { getClientRects: () => [{}], click: () => submitted++ };
    const form = { querySelectorAll: selector => selector === 'input' ? [user, password] : [submit] };
    password.form = form;
    const link = { innerText: 'Sign in', getClientRects: () => [{}], click: () => opened++ };
    let signedOut = true;
    global.document = { querySelectorAll: selector => selector === 'input[type=password]' ? (signedOut ? [] : [password]) : [link] };
    const login = { site: 'linkedin.com', user: 'person@example.test', password: 'saved-secret' };

    global.location = { protocol: 'https:', hostname: 'linkedin.com.evil.example' };
    signedOut = false;
    assert.equal(signIn(login), 'none');
    assert.equal(password.value, '');

    global.location = { protocol: 'https:', hostname: 'www.linkedin.com' };
    signedOut = true;
    assert.equal(signIn(login), 'opened');
    assert.equal(opened, 1);
    signedOut = false;
    assert.equal(signIn(login), 'submitted');
    assert.deepEqual([user.value, password.value, submitted], [login.user, login.password, 1]);
});

test('jobs on the open page are listed once each with a clean link', () => {
    const { listJobs } = require('../src/browser_session.cjs');
    global.location = { origin: 'https://www.linkedin.com' };
    const card = { innerText: 'Support Engineer\nAcme\nSydney, NSW\nAcme' };
    const link = pathname => ({ pathname, innerText: 'Support Engineer\nwith verification', getAttribute: () => null, closest: () => card });
    global.document = { querySelectorAll: () => [link('/jobs/view/42/'), link('/jobs/view/42/'), link('/jobs/view/other')] };
    assert.deepEqual(listJobs(location.origin), [{
        title: 'Support Engineer', details: 'Acme · Sydney, NSW', link: 'https://www.linkedin.com/jobs/view/42/',
    }]);
    assert.deepEqual(listJobs('https://elsewhere.example'), []);
});
