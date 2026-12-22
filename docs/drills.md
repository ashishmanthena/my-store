## Drill 1: remove the OpenRouter key
I predicted: The API would start and the products would still show.
What happened: The API stopped and the products disappeared.
Why: The code stops the API when it cannot find the OpenRouter key.

## Drill 2: change the allowed CORS address
I predicted: The products won't show on the page, but the terminal will still get them.
What happened: The browser showed a CORS error, but curl returned the products.
Why: The browser blocked the response because the frontend address was not allowed by the API.

## Drill 3: stop the API
I predicted: I didn't get to, it happened by accident.
What happened: The page opened, but the products didn't show.
Why: The frontend was running, but the backend was not.

## Drill 4: a model name that doesn't exist
I predicted: The products would load, but the chat would show an error.
What happened: The products loaded, but the chat showed That model isn't available right now. Pick another one.
Why: OpenRouter rejected the invalid model, and the API converted the error into a user-friendly message.

## Drill 5: build the page with a wrong API address
I predicted: The page will open, but the products won't load. Restarting the API won't help. We need to correct the API address and rebuild the frontend.
What happened: The page opened with no products and no chat. After the page was rebuilt with the right address, both came back.
Why:The wrong API address was stored in the built frontend files

## Drill 6: delete node_modules
I predicted:The API would not start because the required packages were deleted.
What happened: The API didn't start. It said "Cannot find package 'express'". After `npm install`, the folder was back (42 MB, 70 folders) and the API started.
Why:Deleting node_modules removed the required packages, and npm install reinstalled them using package.json.

## Drill 7: stop the Postgres container
I predicted:The products would stop loading and the chat would stop working
What happened: The products still loaded and the chat still answered. Only the seed script failed, with ECONNREFUSED. After starting Postgres again, all the data was still there.
Why:The products and chat use local product data instead of Postgres. The Docker volume preserved the database data even when the container was stopped.
