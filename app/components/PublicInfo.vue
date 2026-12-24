<script setup lang="ts">
defineProps<{ section: '/privacy' | '/terms' | '/support' }>()
</script>
<template>
  <main class="public-info">
    <header>
      <a href="/">← Miracker</a>
      <h1>
        {{
          section === '/privacy'
            ? 'Privacy policy'
            : section === '/terms'
              ? 'Terms of service'
              : 'Contact support'
        }}
      </h1>
      <span class="mi-code mi-tint" v-if="section !== '/support'">Effective 25 December 2026</span>
    </header>
    <section v-if="section === '/privacy'">
      <p class="lead">
        Miracker uses your entries to show your routine, track changes over time and suggest adjustments you
        can approve. Your records have no public profile.
      </p>
      <h2>Signing in</h2>
      <p>
        For email sign-up, we store your email and a salted hash of your password. We use these to
        authenticate you. A session cookie keeps you signed in for up to 14 days.
      </p>
      <p>
        If you choose Google, we verify a sign-in token and use its verified email address and Google account
        identifier to create or find your Miracker account. Those are the two Google account fields we store.
        Miracker does not request your Gmail, Drive, contacts or Google health data.
      </p>
      <h2>What you choose to record</h2>
      <p>
        You can enter goals, schedules, walks, sleep, symptoms or notes in a reading, body measurements and
        lab values. Optional tools cover food preferences and allergies, medications, smoking, fasting, prayer
        and other personal practices. These records can reveal sensitive health information or beliefs. Only
        add details you want stored in your account.
      </p>
      <p>
        The app reads CSV files in your browser and sends the entries you confirm to the server. It uses your
        time zone to group entries by day. Built-in rules use your logs to show trends, rotate meals and
        suggest goals. You decide whether to accept a change.
      </p>
      <h2>Where information goes</h2>
      <p>
        Vercel hosts the site and processes requests. Turso stores account data, entries and support messages.
        These providers may process data outside your country. The service operator can access stored
        information to maintain the service, investigate problems and respond to requests.
      </p>
      <p>
        Our hosting and security systems process technical information such as IP addresses and request times.
        Miracker uses short-lived sign-in challenges and hashed rate-limit identifiers to prevent abuse. When
        you open a sign-in form, Google may receive browser and network information to display its sign-in
        button.
      </p>
      <p>
        Miracker does not sell your records, use them for advertising or send your health entries to Google
        for sign-in. We may share information when required by law.
      </p>
      <h2>Your device and reminders</h2>
      <p>
        Your browser stores settings such as theme and device preferences. Optional offline access keeps a
        local copy of your records and pending edits. Anyone using that browser profile may be able to read
        them. Use a private device. Sync first, then choose Customize → This device → Remove offline data to
        remove the copy.
      </p>
      <p>
        If you enable background notifications, we store a browser subscription tied to your session. The
        browser’s delivery provider routes generic reminders. The message omits medication names, doses and
        readings. Disable notifications under This device or through your browser.
      </p>
      <h2>Retention and deletion</h2>
      <p>
        Miracker keeps your account, Google sign-in identifiers and saved records until they are deleted.
        Signing out ends the current session. Removing a scheduled activity or medication leaves previous logs
        intact. You can also <a href="https://myaccount.google.com/connections">disconnect Google</a>.
        Disconnecting Google leaves your Miracker records in place and can prevent you from signing back in.
      </p>
      <p>
        Use the <a href="/support">private support form</a> to request a copy, correction or deletion of your
        information. Give the account email and the type of request. The operator needs to verify account
        ownership before disclosing or deleting records. After deletion, clear local copies on your devices.
        Provider backups may retain copies until they expire.
      </p>
      <h2>Contact and updates</h2>
      <p>
        Support requests go to the operator’s private inbox. We keep the reply address, topic and message
        until the operator closes the request. Please leave out passwords, medical details and reports. You
        can <a href="/support">contact the operator</a> about this policy. Updates appear here with a new
        effective date.
      </p>
    </section>
    <section v-else-if="section === '/terms'">
      <p class="lead">
        Miracker is a personal routine and health journal. By using the service, you agree to these terms and
        choose which information to record.
      </p>
      <h2>Your account</h2>
      <p>
        Use your own email address or Google account. Keep your credentials private and sign out on shared
        computers. Email and Google sign-in use separate account methods. Use the same method each time you
        return.
      </p>
      <h2>Health decisions</h2>
      <p>
        Miracker displays your entries and estimates progress from the activities you log. It does not
        diagnose illness, prescribe treatment or monitor emergencies. Discuss changes to medication, fasting,
        food or exercise with a qualified professional. For urgent help, contact local emergency services.
      </p>
      <p>
        Check imported dates, readings, units and reference ranges against the original source. Verify
        ingredients and allergens before using recipes. Suggestions depend on your inputs and may be
        incomplete or unsuitable.
      </p>
      <h2>Reminders and records</h2>
      <p>
        Notifications may arrive late or fail because of device, network or service settings. Keep an
        independent reminder for time-critical medication. The tracker records only the dose status you enter.
      </p>
      <p>
        Keep your original reports and a separate copy of important records. The service can change or become
        unavailable. Offline edits can be lost if you clear browser storage before they sync.
      </p>
      <h2>Responsible use</h2>
      <p>
        Only add information you have permission to use. Do not access another person’s records, interfere
        with the service or send spam. Access may be restricted to protect people or the service from misuse.
      </p>
      <h2>Your information</h2>
      <p>
        You retain your rights to your entries. You allow Miracker to process them to provide the features you
        choose. The <a href="/privacy">Privacy policy</a> explains how the service handles account
        information, health records and support requests.
      </p>
      <h2>Leaving Miracker</h2>
      <p>
        You can stop using the app at any time. To request account deletion or ask about these terms,
        <a href="/support">contact the operator</a>. Changes to these terms will appear here with a new
        effective date.
      </p>
    </section>
    <ContactForm v-else />
  </main>
</template>
