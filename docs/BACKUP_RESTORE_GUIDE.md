# EventSphere backup and restore guide

EventSphere stores MongoDB records and upload bytes separately. A useful backup includes the database and the matching upload directory from the same maintenance window. MongoDB Database Tools preserve documents and index definitions. EventSphere stores generated filenames in MongoDB and uses those references to check access. [MongoDB Database Tools installation](https://www.mongodb.com/docs/database-tools/installation/)

## Rehearse locally

1. Prepare a loopback replica set with a disposable data directory. Use the spare port and replica-set setup in the project README. Verify that the source instance contains only synthetic data. [Local replica set](../README.md#start-a-local-replica-set)
2. Get the Windows Database Tools from MongoDB. Verify the MSI's signature against MongoDB's signing instructions or use the organization's approved package source. No project runtime dependency is needed. [Verify the Windows package](https://www.mongodb.com/docs/database-tools/verify/windows/)
3. From `server`, point the CLI at the isolated MongoDB member and the directory containing the tools. Reuse this isolated setup only.

   ```powershell
   $env:AUTH_TEST_MONGODB_URI = 'mongodb://127.0.0.1:27223/eventsphere_m15_test'
   $env:MONGODB_TOOLS_BIN = 'C:\Program Files\MongoDB\Tools\100\bin'
   node --test scripts/verifyBackup.js
   ```

The drill seeds synthetic Expo participation, a rating, a ticket and reply. It uploads a profile image and a private PDF through the API. The API stops before MongoDB export and file copy. The drill dumps one named database to a compressed archive and restores it into a randomly named, empty target without any drop option. It counts documents and compares index definitions before the restored API starts. It verifies a restored unique constraint, ticket-to-Expo and reply relationships, and actual HTTP access for the restored uploads. It removes only the disposable namespaces and its temporary file tree.

## Manual backup and separate target

Choose a private directory outside the repository for the archive and copy. Quiesce every API and job process that writes to the source. Take the file copy during the same offline interval. A database-only dump during active writes gives no guarantee that database references and upload bytes match.

The following example is intentionally for the disposable loopback member on port 27223. The identifiers must differ. Create and inspect the target on the isolated member before restore. A fresh target has no existing collections. For production recovery, choose an approved staging clone first and use your provider's approved credentials and recovery procedure.

```powershell
$backupBase = 'mongodb://127.0.0.1:27223'
$backupSource = 'eventsphere_backup_test'
$backupTarget = 'eventsphere_restore_test'
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMdd-HHmmss')
$backupDir = Join-Path $env:LOCALAPPDATA "EventSphere/backups/$stamp"
$archive = Join-Path $backupDir 'database.archive.gz'
New-Item -ItemType Directory -Path $backupDir | Out-Null
mongodump "--uri=$backupBase/$backupSource" "--archive=$archive" --gzip
if ($LASTEXITCODE -ne 0) { throw 'Database dump failed' }
Get-FileHash -Algorithm SHA256 -LiteralPath $archive
mongorestore "--uri=$backupBase/" "--archive=$archive" --gzip "--nsInclude=$backupSource.*" "--nsFrom=$backupSource.*" "--nsTo=$backupTarget.*" --stopOnError
if ($LASTEXITCODE -ne 0) { throw 'Restore failed. Inspect the isolated target.' }
```

Copy the source upload tree to protected backup storage. Restore it into a separate storage location before pointing a test API at it. It includes profile images, Expo banners, floor plans, speaker photos, company logos, product images and private business documents. Confirm upload checksums or compare restored bytes, verify document associations, sample user and relationship counts, and verify owner and unrelated-account downloads. Use a throwaway source and target for duplicate-key drills. Store the archive checksum with the backup and verify it before restoring. Keep production MongoDB credentials out of process arguments and logs by using approved secret injection or the tool's protected config file. [MongoDB dump reference](https://www.mongodb.com/docs/database-tools/mongodump/) · [MongoDB restore reference](https://www.mongodb.com/docs/database-tools/mongorestore/)

For a hosted rollout, propose daily encrypted backups and keep seven recent daily copies subject to owner approval. Restrict read access and monitor backup age. Schedule a recurring restore drill to a separate target, record actual restore duration and recovery point, and document how maintenance is communicated. This repository contains the procedure and drill. A production schedule and retention policy await deployment decisions.

## Local drill result

**PASS on a disposable MongoDB 8.3.11 replica set.** The Authenticode-verified MongoDB Database Tools 100.20.1 created a 4,973-byte archive. The drill recovered 16 documents in 20 collections and checked 92 index definitions, including 20 implicit ID indexes. A duplicate ticket number was rejected after restoration. The restored public PNG (69 bytes) and private PDF (51 bytes) matched the original fixtures. The PDF returned 200 for the owner, 404 for another exhibitor and 401 without a session. The restored ticket worked through the attendee endpoint. The test used no real records, scheduled backups or hosted storage.

## Module 16 recovery review

The verified Module 15 drill is reused for this acceptance phase. The archive and file restoration sequence still targets empty autogenerated databases and temporary upload storage. This module changes neither runtime storage schemas nor upload/download handling. Hosted schedules and protected retention are still unverified. Current recovery boundaries
