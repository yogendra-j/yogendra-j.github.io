---
title: Find Duplicate Files in Google Drive with Apps Script
date: 2023-08-20 00:00:00 +0530
categories: [useful-scripts, javascript]
tags: [js, googlescripts, triggers, googlesheets]     # TAG names should always be lowercase
description: Find files with the same name in Google Drive using Apps Script, with a Google Sheet to remember names between runs.
hidden: true
sitemap: false
---


I synced files from my laptop, tablet and phone, then merged my school Google Drive with my personal one. That left a lot of duplicates, and I wanted to get back to the 200 GB plan instead of paying for 1 TB.

## What you'll need
- Google Apps Script (script.google.com)
- A Google Sheet to remember file names between runs

## Let's start
- Open [Google Apps Script](https://script.google.com/) with the same Google account you use for Drive.
- Click `New project`. It should open a script editor.
- The function goes through the files in Drive and checks whether it has seen each file name before.
- Apps Script stops after 6 minutes. Scanning my Drive took much longer, so the script has to pick up where the last run stopped.
- The file iterator gives you a continuation token. Save it at the end of one run and use it to start the next (think next page token).
- To remember the names already seen, use a column of a Google Sheet. Create a sheet and copy its ID from the URL, the part after `/d/`.
- Add a trigger that runs the function every 5 minutes. When the log says `no files left`, delete the trigger.

The script matches by name only, and two different files can share a name. So it logs matches and deletes nothing. Check each one before you move it to the trash.

### The script

```js
function findDuplicates() {

 var scriptProperties = PropertiesService.getScriptProperties();

 var continuationToken = scriptProperties.getProperty('continuationToken111');

 var sheet = SpreadsheetApp.openById('GOOGLE_SHEET_ID').getActiveSheet();

 var fileNames = getFileNamesFromSheet(sheet);

 // Search for files that are not in the trash
 var files = continuationToken ? DriveApp.continueFileIterator(continuationToken) : DriveApp.searchFiles('trashed = false');

 var startTime = (new Date()).getTime();

 while (files.hasNext() && (new Date()).getTime() - startTime < 260000) { // to make sure the execution completes within 5 min, before next execution is triggered

  var file = files.next();
  var name = file.getName();

  if (fileNames[name]) {
   Logger.log('Duplicate: ' + name + ' ' + file.getUrl());

  } else {

   fileNames[name] = true;

   sheet.appendRow([name]); // Add new file name to the sheet
  }
 }

 if (files.hasNext()) {

  // Save the continuation token if there are more files to process
  scriptProperties.setProperty('continuationToken111', files.getContinuationToken());

 } else {
  Logger.log('no files left');
 }

}


function getFileNamesFromSheet(sheet) {

 var fileNames = {};

 if (sheet.getLastRow() < 1)

  return fileNames;

 var rows = sheet.getRange(1, 1, sheet.getLastRow()).getValues();

 rows.forEach(function(row) {

  fileNames[row[0]] = true;

 });

 return fileNames;

}
```
