# Hackathon Project

This repository contains a combined frontend (React/Vite) and backend (Python/Flask) application, along with a browser extension component.

## Structure

- `components/` - React components
- `extension/` - Browser extension source
- `server.py` - Python backend
- `requirements.txt` - Python dependencies
- `package.json` - Node project configuration

## Getting Started

1. **Frontend**
   ```bash
   npm install
   npm run dev
   ```
2. **Backend**
   ```bash
   python -m venv venv
   source venv/bin/activate   # or venv\Scripts\activate on Windows
   pip install -r requirements.txt
   python server.py
   ```
3. **Browser Extension**
   - Load `extension/` directory as an unpacked extension in Chrome/Edge.

## Notes
- Ensure `.env` or `frontend.env.json` contains necessary environment variables.
- Tailwind CSS configuration is included via `tailwind.config.js`.
