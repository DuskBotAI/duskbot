use rquickjs::{Context, Runtime};

const PAGE_SCRIPTS: &str = include_str!("../src/page.js");

const HARNESS: &str = r#"
globalThis.Event = class { constructor(type) { this.type = type; } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
globalThis.assert = {
    equal(actual, expected) { if (actual !== expected) throw Error('expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual)); },
    deepEqual(actual, expected) { if (!same(actual, expected)) throw Error('expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual)); },
    match(actual, pattern) { if (!pattern.test(actual)) throw Error(JSON.stringify(actual) + ' does not match ' + pattern); },
};
"#;

fn run(test: &str) {
    let runtime = Runtime::new().unwrap();
    let context = Context::full(&runtime).unwrap();
    context.with(|ctx| {
        let source = format!("{HARNESS}\n{PAGE_SCRIPTS}\n{test}");
        if ctx.eval::<(), _>(source).is_err() {
            let error = ctx.catch();
            let message = error.as_exception().map(|e| format!("{:?}: {:?}", e.message(), e.stack())).unwrap_or_else(|| format!("{error:?}"));
            panic!("{message}");
        }
    });
}

#[test]
fn verification_pauses_before_filling_and_the_same_form_can_resume_after_manual_completion() {
    run(r#"
    globalThis.location = { origin: 'https://jobs.example' };
    globalThis.getComputedStyle = () => ({ visibility: 'visible' });
    class Input {
        type = 'email';
        labels = [];
        events = [];
        get value() { return this.text || ''; }
        set value(value) { this.text = value; }
        getClientRects() { return [{}]; }
        dispatchEvent(event) { this.events.push(event.type); }
    }
    globalThis.HTMLInputElement = Input;
    const field = new Input();
    globalThis.document = {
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
    "#);
}

#[test]
fn sign_in_walls_are_handed_back_to_the_person() {
    run(r#"
    globalThis.location = { origin: 'https://jobs.example', pathname: '/login' };
    globalThis.getComputedStyle = () => ({ visibility: 'visible' });
    globalThis.document = { body: { innerText: '' }, querySelectorAll: () => [] };
    assert.match(inspectForm({}, location.origin), /Sign in yourself/);
    location.pathname = '/jobs/1';
    assert.match(inspectForm({}, location.origin), /^Your turn/);
    "#);
}

#[test]
fn application_entry_can_open_easy_apply_and_excludes_final_submission() {
    run(r#"
    let clicked = 0;
    const button = { innerText: 'Easy Apply', getAttribute: () => null, getClientRects: () => [{}], click: () => clicked++ };
    globalThis.getComputedStyle = () => ({visibility:'visible'});
    globalThis.location = {hostname:'www.linkedin.com',pathname:'/jobs/view/123'};
    globalThis.document = {querySelector: () => null, querySelectorAll: () => [button]};
    assert.equal(applicationEntry(false), true);
    assert.equal(clicked, 0);
    assert.equal(applicationEntry(true), true);
    assert.equal(clicked, 1);
    button.innerText = 'Submit application';
    assert.equal(applicationEntry(true), false);
    assert.equal(clicked, 1);
    "#);
}

#[test]
fn saved_login_is_typed_only_on_its_own_website_and_submitted_once() {
    run(r#"
    globalThis.getComputedStyle = () => ({visibility:'visible'});
    class Input {
        constructor(type) { this.type = type; }
        get value() { return this.text || ''; }
        set value(value) { this.text = value; }
        getClientRects() { return [{}]; }
        dispatchEvent() {}
    }
    globalThis.HTMLInputElement = Input;
    const user = new Input('text'), password = new Input('password');
    let submitted = 0, opened = 0;
    const submit = { getClientRects: () => [{}], click: () => submitted++ };
    const form = { querySelectorAll: selector => selector === 'input' ? [user, password] : [submit] };
    password.form = form;
    const link = { innerText: 'Sign in', getClientRects: () => [{}], click: () => opened++ };
    let signedOut = true;
    globalThis.document = { querySelectorAll: selector => selector === 'input[type=password]' ? (signedOut ? [] : [password]) : [link] };
    const login = { site: 'linkedin.com', user: 'person@example.test', password: 'saved-secret' };

    globalThis.location = { protocol: 'https:', hostname: 'linkedin.com.evil.example' };
    signedOut = false;
    assert.equal(signIn(login), 'none');
    assert.equal(password.value, '');

    globalThis.location = { protocol: 'http:', hostname: 'www.linkedin.com' };
    assert.equal(signIn(login), 'none');
    assert.equal(password.value, '');

    globalThis.location = { protocol: 'https:', hostname: 'www.linkedin.com' };
    signedOut = true;
    assert.equal(signIn(login), 'opened');
    assert.equal(opened, 1);
    signedOut = false;
    assert.equal(signIn(login), 'submitted');
    assert.deepEqual([user.value, password.value, submitted], [login.user, login.password, 1]);
    "#);
}

#[test]
fn jobs_on_the_open_page_are_listed_once_each_with_a_clean_link() {
    run(r#"
    globalThis.location = { origin: 'https://www.linkedin.com' };
    const card = { innerText: 'Support Engineer\nAcme\nSydney, NSW\nAcme' };
    const link = pathname => ({ pathname, innerText: 'Support Engineer\nwith verification', getAttribute: () => null, closest: () => card });
    globalThis.document = { querySelectorAll: () => [link('/jobs/view/42/'), link('/jobs/view/42/'), link('/jobs/view/other')] };
    assert.deepEqual(listJobs(location.origin), [{
        title: 'Support Engineer', details: 'Acme · Sydney, NSW', link: 'https://www.linkedin.com/jobs/view/42/',
    }]);
    assert.deepEqual(listJobs('https://elsewhere.example'), []);
    "#);
}

#[test]
fn only_a_page_that_waits_for_an_approval_elsewhere_counts_as_one() {
    let script = include_str!("../src/agent/approval.js");
    run(&format!(
        r#"{script}
    globalThis.getComputedStyle = () => ({{ visibility: 'visible' }});
    const on = (address, title, text, fields = 0) => {{
        const [hostname, ...path] = address.split('/');
        globalThis.location = {{ hostname, pathname: '/' + path.join('/') }};
        globalThis.document = {{ title, body: {{ innerText: text }}, querySelectorAll: () => Array(fields).fill({{ getClientRects: () => [1] }}) }};
        return awaitsApproval();
    }};
    assert.equal(on('www.linkedin.com/checkpoint/challengesV2/AQF', 'LinkedIn App Challenge', 'Check your LinkedIn app'), true);
    assert.equal(on('accounts.google.com/v3/signin/challenge/dp', 'Google Account', 'Check your phone. Google sent a notification to your phone. Tap Yes on the notification to verify it’s you.'), true);
    assert.equal(on('login.microsoftonline.com/common/login', 'Sign in', 'Approve sign in request. Open your Authenticator app, and approve the request.'), true);
    assert.equal(on('www.linkedin.com/checkpoint/challengesV2/AQF', 'Security verification', 'Enter the code we sent to your email', 1), false);
    assert.equal(on('www.linkedin.com/authwall', 'Sign In | LinkedIn', 'Join LinkedIn', 2), false);
    assert.equal(on('www.linkedin.com/jobs/view/1', 'Engineer', 'Our users tap yes in the app'), false);
    assert.equal(on('news.example/authors/30', 'Check your phone less', 'Check your phone less often'), false);
    "#
    ));
}
