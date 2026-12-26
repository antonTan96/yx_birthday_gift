import React, { useEffect, useState, useCallback, useRef } from "react";
import { ArrowBackRounded, Message } from "@mui/icons-material";
import { Button, Box, Modal, Paper, Table, TableCell, TableContainer, TableHead, TableRow, TableBody, TableFooter, TablePagination, Typography } from "@mui/material";
import { invoke } from "@tauri-apps/api/core";


function SavedThoughts() {

  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [thoughts, setThoughts] = useState([]);
  const [cachedPages, setCachedPages] = useState([]);

  // Delete Modal State
  const [isOpenDelete, setIsOpenDelete] = useState(false);
  const [deleteFunction, setDeleteFunction] = useState(null);

  // Edit Modal State
  const [isOpenEdit, setIsOpenEdit] = useState(false);
  const [editFunction, setEditFunction] = useState(null);
  const [editContent, setEditContent] = useState("")

  useEffect(() => {
    if (cachedPages.includes(page)) return;
    invoke("get_thoughts", { start: page * 10, end: (page + 2) * 10 }).then((response) => {

      setThoughts((prev) => {
        let incomingIds = new Set(response.map((ele) => ele.id))
        let newArr = [...prev]
        newArr = newArr.filter((ele) => !incomingIds.has(ele.id)).concat(response)
        newArr.sort((a, b) => a.id - b.id)
        return newArr
      });
    })
    setCachedPages((prev) => [...prev, page]);
  }, [page]);

  useEffect(() => {
    invoke("get_data_file_path", { path: "./thoughts" }).then((response) => {
      invoke("get_num_files", { dir: response }).then((response) => {
        setTotal(response);

      })
    })
  }, [])

  return (
    <div>
      <Button
        component="span"
        style={{ color: "black" }}
        onClick={() => window.history.back()}
        startIcon={<ArrowBackRounded />}>
      </Button>
      <TableContainer component={Paper}>
        <Table sx={{ tableLayout: "fixed", backgroundColor: "rgba(255,255,255,0.1)" }}>

          <TableRow>
            <TablePagination
              rowsPerPageOptions={[]}
              count={total}
              rowsPerPage={10}
              page={page}
              onPageChange={(event, number) => { setPage(number) }}
            />
          </TableRow>

        </Table>
        <Table sx={{ tableLayout: "fixed", backgroundColor: "rgba(255,255,255,0.1)" }}>

          <TableHead>
            <TableRow>
              <TableCell sx={{ width: "20%" }}>Time</TableCell>
              <TableCell sx={{ width: "68%", wordWrap: "break-word", whiteSpace: "normal" }}>
                Thought
              </TableCell>
              <TableCell sx={{ width: "12%", paddingLeft: "30px" }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {thoughts.slice(page * 10, (page + 1) * 10).map((thought, idx) => (
              <TableRow key={thought.time}>
                <TableCell>{thought.time}</TableCell>
                <TableCell
                  sx={{
                    whiteSpace: "normal", // Ensure text wraps
                    wordWrap: "break-word", // Break long words
                    overflowWrap: "break-word", // Ensure long words wrap properly
                  }}
                >
                  {thought.content.split("\n").map((line, index) => (
                    <div key={index}>{line}</div>
                  ))}
                </TableCell>
                <TableCell sx={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Button onClick={() => {
                    setIsOpenEdit(true)
                    setEditContent(thought.content)
                    setEditFunction(() => (editedContent) => {
                      thought.content = editedContent
                      console.log(editedContent)
                      invoke("edit_thought", { id: thought.id, content: editedContent }).then((response) => console.log(response)).catch((error) => console.log(error))
                      setThoughts([...thoughts])
                    })
                  }}>Edit</Button>

                  <Button onClick={() => {
                    setDeleteFunction(() =>
                      () => {
                        invoke("delete_thought", { id: thought.id }).then((response) => console.log(response))
                        setThoughts(thoughts.filter((element) => element.id !== thought.id))
                        setTotal(total - 1)
                      }
                    )
                    setIsOpenDelete(true)
                  }}>Delete</Button>
                </TableCell>
              </TableRow>
            ))}
            <TableRow>
              <TablePagination
                rowsPerPageOptions={[]}
                count={total}
                rowsPerPage={10}
                page={page}
                onPageChange={(event, number) => { setPage(number) }}
              />
            </TableRow>
          </TableBody>

        </Table>
      </TableContainer>
      <MessageModal open={isOpenDelete} setOpen={setIsOpenDelete} deleteFunction={deleteFunction} />
      <EditMessageModal open={isOpenEdit} setOpen={setIsOpenEdit} editFunction={editFunction} content={editContent} />
    </div>
  );
}

function MessageModal(props) {
  return (
    <Modal
      open={props.open}
      onClose={() => {
        props.setOpen(false)
      }}
    >
      <Box style={{
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        position: "absolute",
        textAlign: "center",
        width: "60vw",
        backgroundColor: "#F9D87D",
        border: "2px solid #000000",
        borderRadius: "10px",
        padding: "20px",
      }}>
        <Typography variant="h3" >
          <u>THIS ACTION IS IRREVERSIBLE</u>
        </Typography>

        <Typography variant="body"
          style={{
            fontSize: "20px",
          }}>

          Do you still want to continue?
        </Typography>
        <div>
          <Button variant="contained" onClick={() => {
            props.deleteFunction()
            props.setOpen(false)
          }}
            style={{
              border: "2px solid #000000",
              borderRadius: "10px",
              background: "#DE52EA",
              fontSize: "clamp(6px, calc(1vw + 0.75rem), 32px)",
              marginTop: "20px"
            }}> Yes </Button>
          <Button variant="contained" onClick={() => props.setOpen(false)}
            style={{
              border: "2px solid #000000",
              borderRadius: "10px",
              background: "#DE52EA",
              fontSize: "clamp(6px, calc(1vw + 0.75rem), 32px)",
              marginTop: "20px"
            }}> No </Button>
        </div>

      </Box>
    </Modal>
  );
}

function EditMessageModal(props) {
  const textRef = useRef(null)
  const setTextareaRef = useCallback(
    (node) => {
      textRef.current = node
      if (node && props.open) {
        node.value = props.content ?? "";
        node.focus();
      }
      console.log(node);
    },
    [props.open, props.content]
  );
  return (
    <Modal
      open={props.open}
      onClose={() => {
        props.setOpen(false)
      }}
    >
      <Box style={{
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        position: "absolute",
        textAlign: "center",
        width: "60vw",
        height: "60vh",
        backgroundColor: "#F9D87D",
        border: "2px solid #000000",
        borderRadius: "10px",
        padding: "20px",
      }}>
        <textarea ref={setTextareaRef}
          cols="120"
          style={{ width: "100%", height: "80%", background: "transparent", resize: "none", boxShadow: "none", outline: "none" }}
        />
        <Button variant="contained" onClick={() => {
          let newContent = textRef.current.value.trim()
          if (newContent != "") {
            props.editFunction(newContent)
          }
          props.setOpen(false)
        }}
          style={{
            border: "2px solid #000000",
            borderRadius: "10px",
            background: "#DE52EA",
            fontSize: "clamp(6px, calc(1vw + 0.75rem), 32px)",
            marginTop: "20px"
          }}> Save </Button>
      </Box>
    </Modal>
  );
}

export default SavedThoughts;