// SPDX-License-Identifier: MPL-2.0
// Zotero loads this script before inserting the pane's XHTML fragment.
document.addEventListener("load",function initFacetTags(event){
  if(event.target?.id!=="facettags-preferences")return;
  document.removeEventListener("load",initFacetTags,true);
  Zotero.FacetTagsPreferences(event.target);
},true);
