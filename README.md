# RecipeBoard

[Open the board](https://jiminewlander.github.io/RecipeBoard/)

A public static app with a separate cookbook in each browser profile. No sign-in, server database, tracking or AI. The MIT license covers the code. It does not grant rights to imported content.

## Saving recipes

In Add recipe, paste a public recipe URL and choose Import. RecipeBoard tries Schema.org Recipe JSON-LD, embedded recipe cards and then the publisher’s public WordPress posts endpoint using the URL slug. No third party proxy is used. Check the title and quantities before saving. Most publishers restrict cross-origin requests. If blocked, expand the import help, drag Clip recipe to your desktop bookmarks bar, visit the original page and click that bookmark. Return here, paste the copied structured data and select Extract recipe. Some pages block bookmarks or lack structured data. You can always type ingredients and steps on separate lines.

Review before saving. Photo downloads require permission from the image host. Alternatively choose a local image. Photos are saved as resized JPEGs. Saved instructions and ingredients stay fixed. Open a card to add, replace or remove a local photo, check ingredients, set a star rating (click the same rating to clear), add notes or favorite it. Save changes before closing.

## Backups and iPhone

Use Backups → Download JSON regularly. All data is local to this browser and origin. Clearing data, storage eviction or losing the device can erase the collection. Other apps hosted on the same github.io origin can access IndexedDB. Avoid sensitive notes. Keep backup files private. Restore replaces the current board. Edit in one tab at a time.

Open ios/RecipeBoard.xcodeproj in Xcode, select a signing team and unique bundle ID, and run on an iPhone with iOS 17+. Transfer the backup via Files or AirDrop and tap Import in the viewer. Repeat after changes. The last imported snapshot is available offline.

## Development

Serve docs with python3 -m http.server 8000 --directory docs and visit http://localhost:8000. No build required. GitHub Pages uses main /docs. For tests install jsdom and fake-indexeddb with npm install --no-save --package-lock=false jsdom fake-indexeddb and run node tests/board.cjs.

For sites such as Delish that block direct imports, save the recipe page as HTML and select it under Add a recipe. RecipeBoard also accepts one Schema.org Recipe JSON file. The file is parsed locally and the browser may fetch the referenced image. Review and save to add one card. Backups are a separate feature.

For Instagram, use Add recipe → Paste an Instagram or Reel caption. The URL is optional. The local parser expects separate Ingredients and Method (or Directions/Instructions) headings and one item per line. Review before saving. It can also read captions in saved HTML description tags. Video-only instructions and login screens are unsupported.
