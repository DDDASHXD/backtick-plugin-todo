# Reminders for Backtick

Choose **New → Reminder list** to create a file. Click its heading to rename it. Share it from the document header. Each list has its own access rules, editing session and search results.

## Install

Use Backtick **0.0.21 or later**. Install the release’s **plugin.zip** from the admin plugin store and enable it for the instance. Enable reminder push notifications on each device that should receive them. Inbox delivery works without a push subscription.

## Editing

- Select a row to reveal the description, date, time, extra alert, people, photo and sub-reminder controls. Enter creates a sibling. Shift+Enter adds a line break.
- Use the chevron to fold a group. Checking a parent leaves each child and its alerts alone. Show completed items to reopen them. Clearing completed items keeps unfinished descendants.
- The sharing dialog controls access. Assigning a reminder never grants access. Assignees who lose access stop receiving alerts. An empty assignment sends alerts to every account with access, including inherited folder grants. An anonymous link has no inbox.
- Images are resized to at most 1280 pixels on the longest side and stored as JPEGs in the document. The combined encoded image limit is 3 MB per list. People with a shared or published view can see the images.

## Alerts

Timed deadlines and extra alerts use absolute times. A shortcut such as “30 minutes before” sets a separate timestamp. Changing the deadline leaves that timestamp in place. Date-only reminders default to 9 AM in the recipient’s time zone. Change the time or zone in **Settings → Reminders** for the workspace.

Automatic time zones follow the last device that loaded the plugin. Accounts with no known zone use UTC. The web process checks every 30 seconds, including when editors are closed. After downtime it catches up on timed alerts less than 24 hours old and date-only alerts still due today. It skips completed items and trashed lists. Device push requires Backtick’s normal push setup and permission.

## Development

Use Node 20.19+ or 22. Run `npm ci` and `npm test` to type-check, build plugin.zip and run the tests. The SDK comes from its versioned GitHub release. See the [provider documentation](https://github.com/DDDASHXD/backtick-plugin-template/blob/v3.3.0/docs/documents.md).
