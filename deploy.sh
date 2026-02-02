#!/bin/bash
# Initialize Git
git init
git add .
git commit -m "Initial commit: Video Converter Web App"

# Check for gh CLI
if command -v gh &> /dev/null; then
    echo "Creating private repository on GitHub..."
    gh repo create "video-converter-webapp" --private --source=. --remote=origin --push
    echo "Successfully uploaded to GitHub!"
else
    echo "GitHub CLI (gh) not found."
    echo "Please create a new repository on GitHub manually."
    echo "Then run the following commands:"
    echo "  git remote add origin <YOUR_REPO_URL>"
    echo "  git branch -M main"
    echo "  git push -u origin main"
fi
