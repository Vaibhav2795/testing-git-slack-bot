import fetch from "node-fetch"
import dotenv from "dotenv"

// Load environment variables
dotenv.config()

// Configuration
const GITHUB_REPO =
  process.env.GITHUB_REPO ||
  "https://github.com/Vaibhav2795/testing-git-slack-bot"
const SLACK_WEBHOOK_URL = process.env.SLACK_WEBHOOK_URL
const GITHUB_TOKEN = process.env.GITHUB_TOKEN // Optional: for private repos or higher rate limits
const CHECK_INTERVAL = (1 / 2) * 60 * 1000 // 30 seconds in milliseconds

// Extract owner and repo from GitHub URL
function parseGitHubRepo(repoUrl) {
  const match = repoUrl.match(/github\.com\/([^\/]+)\/([^\/]+)/)
  if (!match) {
    throw new Error(`Invalid GitHub repository URL: ${repoUrl}`)
  }
  return {
    owner: match[1],
    repo: match[2].replace(/\.git$/, ""),
  }
}

// Store the latest commit SHA in memory
let latestCommitSha = null

// Fetch the latest commit from GitHub
async function fetchLatestCommit(owner, repo) {
  try {
    const url = `https://api.github.com/repos/${owner}/${repo}/commits`
    console.log(`[${new Date().toISOString()}] Fetching commits from: ${url}`)

    // Build headers
    const headers = {
      Accept: "application/vnd.github.v3+json",
      "User-Agent": "github-slack-notifier",
    }

    // Add authentication token if provided
    if (GITHUB_TOKEN) {
      headers.Authorization = `token ${GITHUB_TOKEN}`
    }

    const response = await fetch(url, { headers })

    if (!response.ok) {
      let errorMessage = `GitHub API error: ${response.status} ${response.statusText}`

      // Provide specific error messages for common status codes
      if (response.status === 404) {
        errorMessage = `Repository not found: ${owner}/${repo}. Please check if the repository exists and is accessible.`
      } else if (response.status === 409) {
        errorMessage = `Repository is empty (no commits found): ${owner}/${repo}. The repository needs at least one commit to monitor.`
      } else if (response.status === 403) {
        const rateLimitRemaining = response.headers.get("x-ratelimit-remaining")
        const rateLimitReset = response.headers.get("x-ratelimit-reset")
        if (rateLimitRemaining === "0") {
          const resetTime = rateLimitReset
            ? new Date(parseInt(rateLimitReset) * 1000).toISOString()
            : "unknown"
          errorMessage = `GitHub API rate limit exceeded. Limit resets at: ${resetTime}. Consider adding a GITHUB_TOKEN for higher limits.`
        } else {
          errorMessage = `Access forbidden: ${owner}/${repo}. The repository might be private. Add a GITHUB_TOKEN to your .env file for private repositories.`
        }
      } else if (response.status === 401) {
        errorMessage = `Authentication failed. Please check your GITHUB_TOKEN if using one.`
      }

      // Try to get error details from response body
      try {
        const errorBody = await response.text()
        if (errorBody) {
          const errorJson = JSON.parse(errorBody)
          if (errorJson.message) {
            errorMessage += ` Details: ${errorJson.message}`
          }
        }
      } catch (e) {
        // Ignore JSON parse errors
      }

      throw new Error(errorMessage)
    }

    const commits = await response.json()

    if (!Array.isArray(commits) || commits.length === 0) {
      throw new Error(
        `No commits found in repository: ${owner}/${repo}. The repository appears to be empty.`
      )
    }

    return commits[0] // Return the latest commit
  } catch (error) {
    console.error(
      `[${new Date().toISOString()}] Error fetching commits:`,
      error.message
    )
    throw error
  }
}

// Send notification to Slack
async function sendSlackNotification(commit, owner, repo) {
  if (!SLACK_WEBHOOK_URL) {
    throw new Error("SLACK_WEBHOOK_URL environment variable is not set")
  }

  const commitUrl = `https://github.com/${owner}/${repo}/commit/${commit.sha}`
  const authorName = commit.commit.author.name
  const commitMessage = commit.commit.message.split("\n")[0] // Get first line of commit message
  const repoName = `${owner}/${repo}`

  const message = {
    text: `🚀 New commit detected in ${repoName}`,
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: `🚀 New Commit in ${repoName}`,
        },
      },
      {
        type: "section",
        fields: [
          {
            type: "mrkdwn",
            text: `*Author:*\n${authorName}`,
          },
          {
            type: "mrkdwn",
            text: `*Repository:*\n${repoName}`,
          },
        ],
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Commit Message:*\n\`\`\`${commitMessage}\`\`\``,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `<${commitUrl}|View Commit on GitHub>`,
        },
      },
    ],
  }

  try {
    console.log(`[${new Date().toISOString()}] Sending Slack notification...`)

    const response = await fetch(SLACK_WEBHOOK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(message),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(
        `Slack API error: ${response.status} ${response.statusText} - ${errorText}`
      )
    }

    console.log(
      `[${new Date().toISOString()}] ✅ Slack notification sent successfully`
    )
  } catch (error) {
    console.error(
      `[${new Date().toISOString()}] ❌ Error sending Slack notification:`,
      error.message
    )
    throw error
  }
}

// Check for new commits
async function checkForNewCommits() {
  try {
    const { owner, repo } = parseGitHubRepo(GITHUB_REPO)
    const latestCommit = await fetchLatestCommit(owner, repo)
    const currentCommitSha = latestCommit.sha

    if (latestCommitSha === null) {
      // First run - just store the SHA without sending notification
      latestCommitSha = currentCommitSha
      console.log(
        `[${new Date().toISOString()}] 📌 Initial commit SHA stored: ${currentCommitSha.substring(
          0,
          7
        )}`
      )
      console.log(
        `[${new Date().toISOString()}] ⏰ Monitoring started. Checking every 5 minutes...`
      )
    } else if (latestCommitSha !== currentCommitSha) {
      // New commit detected
      console.log(`[${new Date().toISOString()}] 🔔 New commit detected!`)
      console.log(
        `[${new Date().toISOString()}] Previous: ${latestCommitSha.substring(
          0,
          7
        )}`
      )
      console.log(
        `[${new Date().toISOString()}] Current: ${currentCommitSha.substring(
          0,
          7
        )}`
      )

      await sendSlackNotification(latestCommit, owner, repo)

      // Update the stored SHA
      latestCommitSha = currentCommitSha
    } else {
      console.log(
        `[${new Date().toISOString()}] ✅ No new commits (latest: ${currentCommitSha.substring(
          0,
          7
        )})`
      )
    }
  } catch (error) {
    console.error(
      `[${new Date().toISOString()}] ❌ Error in checkForNewCommits:`,
      error.message
    )
  }
}

// Main function
async function main() {
  console.log("=".repeat(60))
  console.log("GitHub Slack Notifier")
  console.log("=".repeat(60))

  // Validate environment variables
  if (!SLACK_WEBHOOK_URL) {
    console.error(
      "❌ ERROR: SLACK_WEBHOOK_URL environment variable is required"
    )
    console.error("Please set it in your .env file or environment variables")
    process.exit(1)
  }

  if (!GITHUB_REPO) {
    console.error("❌ ERROR: GITHUB_REPO environment variable is required")
    process.exit(1)
  }

  console.log(`📦 Repository: ${GITHUB_REPO}`)
  console.log(`🔗 Slack Webhook: ${SLACK_WEBHOOK_URL.substring(0, 30)}...`)
  console.log(`⏱️  Check interval: 5 minutes`)
  console.log("=".repeat(60))
  console.log("")

  // Perform initial check
  await checkForNewCommits()

  // Set up interval to check every 5 minutes
  setInterval(checkForNewCommits, CHECK_INTERVAL)
}

// Handle uncaught errors
process.on("unhandledRejection", (error) => {
  console.error(`[${new Date().toISOString()}] Unhandled rejection:`, error)
})

// Start the bot
main().catch((error) => {
  console.error(`[${new Date().toISOString()}] Fatal error:`, error)
  process.exit(1)
})
