# Chat assistant

The assistant runs off-platform, since a serverless function can't hold a thread open. `api/live-chat.js` meters turns and forwards them. When the assistant is down, the widget isn't drawn; an open thread still takes an email address and mails it on.
