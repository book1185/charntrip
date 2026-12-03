# Planning with an AI

Use **Plan with AI** from My trips to create a trip, or from a trip's toolbar to add stops. Empty itineraries also show an invitation to start with AI.

1. Enter the destination, dates, pace, and preferences. Mention group size, budget, accessibility, transport and must-see places when relevant. Copy the prompt and open ChatGPT or use another AI.
2. Refine the plan in the AI conversation. Copy its final JSON response into **Paste response**, or open a JSON file. Existing prose itineraries can be converted by the AI with the same prompt.
3. Preview the day-by-day route. Edit day dates and titles, stop names, categories, times, locations, notes, map links and estimates. Move stops up or down or remove unwanted draft stops. Save to create the trip or add the reviewed stops.

The regular timeline remains the editor after import: drag to reorder, use the stop menu to edit or move to another day, add photos/files, and manage linked costs in Budget. AI suggestions do not create confirmed reservations or payments.

## Data and import behavior

- No AI API or automatic data transfer is involved. The user copies the prompt to their chosen provider.
- Trip destination and dates prefill the brief. Existing stop names, dates, times and locations are included only when explicitly selected. Traveler identities, emails, private attachments and financial records are not exported in this flow.
- The AI response uses a small draft contract: `title`, `destination`, and `days` containing `date`, `title`, and `stops`. Stop fields are described in the generated prompt in `ai-plan.ts`.
- JSON fences are accepted. Prose, invalid dates/times, unsupported fields, saved IDs in Add mode, deletions and invalid map URLs are rejected. Error messages offer a repair prompt to take back to the AI.
- Drafts support up to 60 days, 50 stops per day, 300 stops total and 450,000 characters. Review edits are validated again on save.
- A new trip receives the draft title and destination. Added dates use all existing travelers. New trips start without travelers; add them afterward.
- For an existing trip, new stops append to their dates. Existing day titles, routes, attendance, stops, bookings and costs are preserved. Draft titles apply to newly created days only. Repeated stop names on the same date are flagged for review.
- Costs are optional totals for the whole group. They are saved as `ESTIMATE`, `UNPAID`, and unassigned to people. The user can later split them in Budget.
- Add mode allocates new temporary IDs. Refine mode retains verified saved-stop IDs. Neither mode emits removal instructions. Saving uses the existing authorized, transactional `applyTripJson` server action. Server validation failure rolls back the transaction.
- Drafts live in the open dialog. Closing a populated draft requires confirmation. Reimporting the same draft again adds another set of stops.

The advanced JSON editor remains available separately for full exports and deliberate updates to existing records.

## Refining a saved itinerary

Inside a trip, choose **Refine existing itinerary** under **What would you like to do?** Set the dates and describe the desired change. The copied prompt includes saved stop IDs, names, dates, times, locations, map links and notes for those dates. Review that text before sharing it with an AI.

The AI retains `existingStopId` for saved stops. The review labels these **Update saved stop**, shows the original title/time, and labels additional suggestions **New stop**. **Apply reviewed changes** updates the reviewed stops. Omitted stops remain saved. Reordering replaces only the included saved stops' positions; omitted stops and bookings keep their slots. New stops append. Saved stops must remain on their original dates in this flow; use the regular timeline's Move to day action to move them.

Updates preserve the original stop's photos, attachments, links, icons, traveler selection, transport metadata and linked costs. The AI may change the reviewed name, category, same-day times, location, map link and notes. Existing day titles and attendance remain saved as before. Additional estimates create new unpaid estimated costs; existing costs and payments are never replaced. New/add mode rejects saved-stop references. Unknown IDs, duplicate references and saved-stop date changes are rejected before saving.
