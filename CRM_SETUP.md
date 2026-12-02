# Sai Associate CRM

## Upgrade and run

This version uses the existing Sai Associate CRM SQL Server database. It also supports a fresh install against an empty SQL Server database. Keep your existing database and local uploads when upgrading. The source ZIP does not include database rows, uploads, or installed dependencies.

1. Extract the ZIP and open PowerShell in its `backend` folder. The default Django database configuration points to `.\SQLEXPRESS`, database `Sai_Associate_CRM`, with Windows authentication and ODBC Driver 18. If your existing instance uses different settings, copy those connection settings into `backend/config/settings.py`.
2. Install dependencies and apply migrations from the updated backend.

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   .\.venv\Scripts\python.exe manage.py migrate
   .\.venv\Scripts\python.exe manage.py runserver
   ```

3. In a second PowerShell window opened in the `frontend` folder, start React.

   ```powershell
   npm ci
   npm run dev
   ```

4. Open http://localhost:5173 and choose **Register as Super Admin**. Every successful registration creates a Super Admin. Keep the registration page within the network where people are allowed to create Super Admin accounts.
5. Sign in, then go to **Masters → Staff**. Create an account, optionally attach a profile photo and documents, and choose page permissions during the wizard. Leave the username or password blank to generate that field. Share the credentials shown after creation with the staff member.
6. To change access later, open **Masters → Menu Permissions**, select the staff member, change the checkboxes, and save. For task progress, grant both **Tasks → View** and **Tasks → Update**. Assignment, deletion, and editing assignments are reserved for Super Admins.
7. In **Tasks**, assign a customer, service, time in IST, and staff member. The staff member can sign in through the same login page, open their task, and save notes and progress.

The optional `CRM_TASK_ADMIN_LOGIN_IDS` setting from the earlier task build still recognizes trusted legacy accounts. Set it only for existing logins that should have full Super Admin access. New registrations do not require this setting. For a stable signing key across backend restarts or multiple workers, set `CRM_SECRET_KEY` to the same private random value in each backend process. Without it, the local development server uses a temporary key and users may need to sign in again after a restart. The frontend can target another backend URL through `VITE_CRM_API_URL`; configure the matching frontend origin in Django’s CORS settings.

## Transactions and reporting

- In **Transactions**, use a customer and product from the masters. Enter the transaction date, due date, amount, and paid amount. The CRM computes pending amount as amount minus paid amount.
- In **Staff Reports** or **Reports**, filter partial and complete service work by party, staff, service, status, or scheduled dates. Use **Download CSV** to export the current filters. Staff service reports require access to Tasks and contain only their own work.
- To bill a party monthly, enable **Monthly Billing** on its Customer record. Under **Reports → Monthly Billing**, select a month and apply filters. The report includes transactions dated in the selected month for customers with Monthly Billing enabled, with amount, paid, and pending totals.
- Staff photos and documents are stored under `backend/local_uploads/staff/<staff_id>/<kind>/`. Files are served through an authenticated download endpoint. Include this directory when backing up or moving an installation.

## Integration and verification

- `backend/accounts/models.py` and migration `0009_integrated_crm.py` add account type, parent groups, individual grants, local staff file metadata, transactions, and the customer billing flag. The migration uses existing legacy tables when present and copies readable legacy role grants to the corresponding staff accounts.
- `accounts/access.py`, `views.py`, `staff_access_views.py`, `task_views.py`, `business_views.py`, and `urls.py` connect authentication, authorization, staff administration, assignments, and reports to the data.
- `frontend/src/App.jsx` and the dashboard layout apply the server’s menu access. Existing master and staff pages use the new fields and endpoints. Registration, individual permissions, reports, and transactions use the existing React layout and HTTP client.

Run the isolated backend integration test and build from their respective folders.

```powershell
.\.venv\Scripts\python.exe manage.py test accounts --settings=config.test_settings
npm run build
```
