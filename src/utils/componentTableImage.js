// 以圖片替代: a part can show one picture instead of its 針法表格.
//
// Stored on the part as `content.use_image` (bool) and `content.image_url` (string). The rows are
// kept (hidden), so turning the option off brings the table back. With no table there is no
// position to track: progress is 0% until 完成此部位, then 100%.

/** True when the part shows its picture instead of the stitch table. */
export function isTableImageMode(component) {
  return component?.content?.use_image === true
}

/** The part's picture URL ('' when none yet). */
export function getTableImageUrl(component) {
  const url = component?.content?.image_url
  return typeof url === 'string' ? url.trim() : ''
}

/**
 * Copy of a part list ready to save: parts set to 以圖片替代 drop whatever was typed in their
 * hidden 針法表格 (rows, row groups, stitch totals). Other parts are returned as they are.
 */
export function clearTablesOfImageParts(componentList) {
  if (!Array.isArray(componentList)) return componentList
  return componentList.map((component) => {
    if (!isTableImageMode(component)) return component
    return {
      ...component,
      content: {
        ...component.content,
        row_list: [],
        row_groups: [],
        consume: 0,
        generate: 0
      }
    }
  })
}
