"""Use the visible editor category before tapping a note tool."""
def tap_tool(page,key):
    control=page.locator(f'#pad [data-key="{key}"]')
    panel=control.locator('xpath=ancestor::*[@data-panel]')
    if panel.count() and panel.is_hidden():
        page.tap(f'#pad [data-page="{panel.get_attribute("data-panel")}"]')
    control.tap()
