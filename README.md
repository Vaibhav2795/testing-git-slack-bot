# GitHub Bot

A Node.js bot for automating GitHub operations, including monitoring GitHub repositories and sending Slack notifications for new commits.

## Getting Started

### Installation

```bash
npm install
```

### Usage

#### GitHub Slack Notifier

The `github-slack-notifier.js` script monitors a public GitHub repository for new commits and sends notifications to a Slack channel.

**Setup:**

1. Copy the example environment file:

   ```bash
   cp .env.example .env
   ```

2. Edit `.env` and add your configuration:

   ```env
   SLACK_WEBHOOK_URL=https://hooks.slack.com/services/xxxx/yyyy/zzzz
   GITHUB_REPO=https://github.com/thales-markets/contracts
   ```

   - **SLACK_WEBHOOK_URL**: Your Slack Incoming Webhook URL. See detailed instructions below.
   - **GITHUB_REPO**: The GitHub repository URL to monitor (e.g., `https://github.com/owner/repo`)

**How to get SLACK_WEBHOOK_URL:**

1. Go to [https://api.slack.com/apps](https://api.slack.com/apps) and sign in to your Slack workspace
2. Click **"Create New App"** → **"From scratch"**
3. Give your app a name (e.g., "GitHub Notifier") and select your workspace, then click **"Create App"**
4. In the left sidebar, click **"Incoming Webhooks"**
5. Toggle **"Activate Incoming Webhooks"** to **On**
6. Click **"Add New Webhook to Workspace"**
7. Select the channel where you want to receive notifications (e.g., `#general` or `#github-updates`)
8. Click **"Allow"**
9. Copy the **Webhook URL** (it will look like: `https://hooks.slack.com/services/XXXXX/YYYYY/ZZZZZ`)
10. Paste this URL into your `.env` file as the value for `SLACK_WEBHOOK_URL`

11. Run the notifier:

    ```bash
    npm run notifier
    ```

    Or directly:

    ```bash
    node github-slack-notifier.js
    ```

**How it works:**

- The script checks the specified GitHub repository for new commits every 5 minutes
- On the first run, it stores the latest commit SHA without sending a notification
- When a new commit is detected, it sends a formatted message to your Slack channel
- The Slack message includes:
  - Commit message
  - Author name
  - Link to the commit on GitHub
  - Repository name

**Example Slack Message:**

- Header: "🚀 New Commit in owner/repo"
- Author and Repository fields
- Commit message in a code block
- Link to view the commit on GitHub

## Project Structure

```
github-bot/
├── github-slack-notifier.js  # GitHub to Slack commit notifier
├── index.js                  # Main entry point
├── package.json              # Project dependencies and scripts
├── .env.example              # Example environment variables
├── .gitignore                # Git ignore rules
└── README.md                 # Project documentation
```

## Environment Variables

Create a `.env` file in the project root with the following variables:

- `SLACK_WEBHOOK_URL` (required): Your Slack Incoming Webhook URL
- `GITHUB_REPO` (optional): GitHub repository URL to monitor (defaults to `https://github.com/thales-markets/contracts`)

## License

ISC
