# 3D printing in SPACE Shop

The shop has a **3D Printing** section for custom jobs and a **Printed works** gallery.
Custom jobs use quotes instead of stock: the shop sets a total in Ghana cedis for each job.
Sending a request or accepting a quote does not take an online payment or create a retail order, receipt, or finance entry.

## Activate the service

1. In Supabase, open **SQL Editor → New query**. Copy and run the entire [20261130000000_shop_3d_printing.sql](../supabase/migrations/20261130000000_shop_3d_printing.sql) file after the existing shop setup. It can be rerun and creates the private `club-print-gallery` photo bucket.
2. For direct uploads, run [20261130010000_print_model_uploads.sql](../supabase/migrations/20261130010000_print_model_uploads.sql). If the gallery and links already work, this is the only new SQL file to run.
3. Deploy the updated SPACE site. This requires no new keys or scheduled jobs.
4. Check **SPACE Shop → 3D Printing** with a member account and **Manage shop → 3D Printing** with an administrator account. The existing shop setting to accept new orders also controls whether members can send new print requests. Closing the shop preserves the gallery and existing requests.

## Post a completed print

1. Go to **SPACE Shop → Manage shop → 3D Printing → Post a printed work**.
2. Use a photo of a print you made or have permission to show. Upload one JPG, PNG or WebP photo up to 8 MB. Add the name and optionally the material, dimensions, or what it was made for.
3. Tick **Publish to the member gallery** and choose **Save post**. Leave it unchecked for a draft. To hide a post or replace its photo, choose **Edit post**.
4. Use **View member page** to see what approved club members can see. Tap any gallery photo to open it full size, then pinch or use the zoom buttons.

## Process a print request

- **Member:** Select **Request a quote**. Describe the job, enter the quantity and attach one STL, 3MF, OBJ, STEP or STP file up to 20 MB, or paste an HTTPS link. Use a link for larger files or drawings, and give the shop permission to open it.
- **Administrator:** Open the request and use **Download model** or **Open shared model** if one was provided. Select **Send quote**. Enter the job total in GHS and a note explaining the estimated lead time and collection arrangements. The member receives a SPACE notification.
- **Member:** Open **My print requests** to review and accept or decline the quote.
- **Administrator:** When the quote is accepted, use **Start printing**, **Mark ready**, and then **Mark collected**. An administrator can cancel an unfinished request with a reason. Each change is kept in the request history.
- Agree on how payment will be collected. If payment is taken, record it through the existing Finance workflow; the 3D Printing section records service progress.

The gallery is visible only to approved club members. Requests, their history, and uploaded models are visible only to the requester and administrators. Sharing permissions for external links are controlled by the source. Include gallery photos and uploaded models in [Storage backups](backup_restore.md) as well as backing up the database records.
