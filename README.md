# XadrezMineiros

This project is an Ionic/Angular application for XadrezMineiros.

## How to Deploy

This project is deployed to Firebase Hosting. To deploy the application, follow these steps:

### Prerequisites

- [Node.js](https://nodejs.org/) installed.
- [Firebase CLI](https://firebase.google.com/docs/cli) installed. You can install it with the following command:
  ```bash
  npm install -g firebase-tools
  ```

### Deployment Steps

1. **Install Dependencies:**

   Open a terminal in the project's root directory and run the following command to install the necessary dependencies:

   ```bash
   npm install
   ```

2. **Build the Application:**

   Build the application for production using the following command:

   ```bash
   ng build --prod
   ```

   If you encounter an error related to OpenSSL (e.g., `ERR_OSSL_EVP_UNSUPPORTED`), you may need to use the following command instead:

   **For Windows:**
   ```bash
   set NODE_OPTIONS=--openssl-legacy-provider && ng build --prod
   ```

   **For Linux/macOS:**
   ```bash
   NODE_OPTIONS=--openssl-legacy-provider ng build --prod
   ```

   This command will create a `www` directory with the production-ready application.

3. **Deploy to Firebase:**

   Finally, deploy the application to Firebase Hosting with the following command:

   ```bash
   firebase deploy
   ```

   This command will upload the contents of the `www` directory to Firebase Hosting. After the command finishes, the application will be available at the project's Firebase URL.
